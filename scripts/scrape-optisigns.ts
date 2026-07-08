import axios from "axios";
import TurndownService from "turndown";
import { JSDOM } from "jsdom";
import slugify from "slugify";
import fs from "fs-extra";
import path from "path";

type ZendeskArticle = {
  id: number;
  title: string;
  html_url: string;
  body: string;
  updated_at: string;
};

type ZendeskResponse = {
  articles: ZendeskArticle[];
  next_page: string | null;
};

const BASE_URL =
  "https://support.optisigns.com/api/v2/help_center/en-us/articles.json?per_page=30";

const OUTPUT_DIR = path.join(process.cwd(), "data", "articles");

const turndown = new TurndownService({
  headingStyle: "atx",
  codeBlockStyle: "fenced",
  bulletListMarker: "-",
});

turndown.addRule("removeImagesWithEmptySrc", {
  filter: (node) =>
    node.nodeName === "IMG" && !(node as HTMLImageElement).getAttribute("src"),
  replacement: () => "",
});

function cleanHtml(html: string): string {
  const dom = new JSDOM(html);
  const document = dom.window.document;

  document
    .querySelectorAll("script, style, nav, footer, header")
    .forEach((el) => {
      el.remove();
    });

  document.querySelectorAll("a[href]").forEach((link) => {
    const href = link.getAttribute("href");
    if (!href) return;

    if (href.startsWith("https://support.optisigns.com")) {
      link.setAttribute(
        "href",
        href.replace("https://support.optisigns.com", ""),
      );
    }
  });

  document.querySelectorAll("img[src]").forEach((img) => {
    const src = img.getAttribute("src");
    if (!src) return;

    if (src.startsWith("//")) {
      img.setAttribute("src", `https:${src}`);
    }
  });

  return document.body.innerHTML;
}

function articleToMarkdown(article: ZendeskArticle): string {
  const cleanBody = cleanHtml(article.body);
  const markdown = turndown.turndown(cleanBody).trim();

  return `---
id: ${article.id}
title: "${article.title.replace(/"/g, '\\"')}"
source: "${article.html_url}"
updated_at: "${article.updated_at}"
---

# ${article.title}

${markdown}
`;
}

async function fetchArticles(): Promise<ZendeskArticle[]> {
  const articles: ZendeskArticle[] = [];
  let nextUrl: string | null = BASE_URL;

  while (nextUrl && articles.length < 30) {
    const apiResponse: { data: ZendeskResponse } =
      await axios.get<ZendeskResponse>(nextUrl);
    articles.push(...apiResponse.data.articles);
    nextUrl = apiResponse.data.next_page;
  }

  return articles.slice(0, 30);
}

async function main() {
  await fs.ensureDir(OUTPUT_DIR);

  const articles = await fetchArticles();

  for (const article of articles) {
    const slug = slugify(article.title, {
      lower: true,
      strict: true,
    });

    const fileName = `${slug || article.id}.md`;
    const filePath = path.join(OUTPUT_DIR, fileName);

    const markdown = articleToMarkdown(article);

    await fs.writeFile(filePath, markdown, "utf-8");

    console.log(`Saved: ${fileName}`);
  }

  console.log(`Done. Exported ${articles.length} articles.`);
}

main().catch((error) => {
  console.error("Scrape failed:", error.message);
  process.exit(1);
});
