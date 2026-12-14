import { canonicalOrigin, siteDescription } from "./config.js";
import { getPapers, getPosts, getProjects } from "./content.js";
import { escapeXml } from "./html.js";
import { sendServerError } from "./respond.js";

function renderSitemap(posts, projects, papers) {
  const urls = [
    { loc: `${canonicalOrigin}/` },
    { loc: `${canonicalOrigin}/blog/` },
    { loc: `${canonicalOrigin}/papers/` },
    { loc: `${canonicalOrigin}/projects/` },
    ...posts.map((post) => ({
      loc: `${canonicalOrigin}/blog/${encodeURIComponent(post.slug)}/`,
      lastmod: post.date,
    })),
    ...projects.map((project) => ({
      loc: `${canonicalOrigin}/projects/${encodeURIComponent(project.slug)}/`,
      lastmod: project.date,
    })),
    ...papers.map((paper) => ({
      loc: `${canonicalOrigin}/papers/${encodeURIComponent(paper.slug)}/`,
    })),
  ];

  const entries = urls
    .map(({ loc, lastmod }) => {
      const lastmodMarkup = lastmod
        ? `\n    <lastmod>${escapeXml(lastmod)}</lastmod>`
        : "";
      return `  <url>\n    <loc>${escapeXml(loc)}</loc>${lastmodMarkup}\n  </url>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}

function formatRssDate(date) {
  if (!date) {
    return "";
  }

  const parsedDate = new Date(`${date}T00:00:00Z`);
  return Number.isNaN(parsedDate.getTime()) ? "" : parsedDate.toUTCString();
}

function renderRss(posts) {
  const items = posts
    .map((post) => {
      const link = `${canonicalOrigin}/blog/${encodeURIComponent(post.slug)}/`;
      const publishedDate = formatRssDate(post.date);
      const dateMarkup = publishedDate
        ? `\n      <pubDate>${escapeXml(publishedDate)}</pubDate>`
        : "";
      // Feed readers can't resolve root-relative URLs, so make them absolute.
      const content = post.html
        .replace(/\b(src|href)="\/(?!\/)/g, `$1="${canonicalOrigin}/`)
        .replace(/\]\]>/g, "]]]]><![CDATA[>");

      return `    <item>
        <title>${escapeXml(post.title)}</title>
        <link>${escapeXml(link)}</link>
        <guid isPermaLink="true">${escapeXml(link)}</guid>${dateMarkup}
        <description><![CDATA[${content}]]></description>
      </item>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
  <rss version="2.0">
    <channel>
      <title>Ewan Fabiani - Writing</title>
      <link>${canonicalOrigin}/blog/</link>
      <description>${escapeXml(siteDescription)}</description>
      <language>en</language>
  ${items}
    </channel>
  </rss>
  `;
}

export async function serveSitemap(response) {
  try {
    const [posts, projects, papers] = await Promise.all([
      getPosts(),
      getProjects(),
      getPapers(),
    ]);
    response.writeHead(200, {
      "Content-Type": "application/xml; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
    });
    response.end(renderSitemap(posts, projects, papers));
  } catch (error) {
    console.error("Failed to render sitemap:", error);
    sendServerError(response, "Unable to load sitemap.");
  }
}

export async function serveFeed(response) {
  try {
    const posts = await getPosts();
    response.writeHead(200, {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
    });
    response.end(renderRss(posts));
  } catch (error) {
    console.error("Failed to render RSS feed:", error);
    sendServerError(response, "Unable to load RSS feed.");
  }
}
