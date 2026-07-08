## Scraping & Markdown Ingestion

This project ingests public OptiSigns Help Center articles using the Zendesk Help Center API.

Process:

1. Fetch public articles from Zendesk API.
2. Clean unnecessary HTML elements.
3. Preserve headings, links, images, and code blocks.
4. Convert HTML content to Markdown.
5. Save each article as a separate `.md` file.

Output folder:

`data/articles`

Total exported articles: 30
