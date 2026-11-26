import { createServer } from "node:http";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { marked } from "marked";
import markedKatex from "marked-katex-extension";
import sanitizeHtml from "sanitize-html";

const root = path.dirname(fileURLToPath(import.meta.url));
const isDevelopment =
  process.argv.includes("--dev") || process.env.NODE_ENV === "development";
const blogDirectory = path.join(root, "blog");
const katexDirectory = path.join(root, "node_modules", "katex", "dist");
const papersDirectory = path.join(root, "papers");
const projectsDirectory = path.join(root, "projects");
const staticDirectory = path.join(root, "static");
const canonicalOrigin = "https://ewanfabiani.com";
const siteDescription =
  "Ewan Fabiani's personal website featuring software projects, technical writing, and developer experiences.";
const notFoundMessages = [
  "This page was never ratified by the RFC committee.",
  "Congratulations, you found an undocumented endpoint.",
  "This URL has been deprecated due to lack of funding.",
  "Page not found. Maybe it's still \"coming soon\".",
  "Have you tried turning the internet off and on again?",
  "This endpoint has gone to touch grass.",
];
const featuredProjectFilenames = ["d5-crypto.md"];
const staticFiles = new Map([
  ["/fonts/IBMPlexMono-Italic.woff2", path.join(root, "fonts", "IBMPlexMono-Italic.woff2")],
  ["/fonts/IBMPlexMono-Regular.woff2", path.join(root, "fonts", "IBMPlexMono-Regular.woff2")],
  ["/fonts/IBMPlexMono-SemiBold.woff2", path.join(root, "fonts", "IBMPlexMono-SemiBold.woff2")],
  ["/robots.txt", path.join(root, "robots.txt")],
  ["/style.css", path.join(root, "style.css")],
]);
const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".gif": "image/gif",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".ttf": "font/ttf",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};
const trackingScript = `    <script
      defer
      src="https://tracking.ewanfabiani.com/script.js"
      data-website-id="5664f9a9-0120-4e26-875c-c4cad0a2e5a4"
    ></script>`;

marked.use(markedKatex({ nonStandard: true, throwOnError: false }));

const katexMathTags = [
  "annotation",
  "math",
  "menclose",
  "mfrac",
  "mi",
  "mmultiscripts",
  "mn",
  "mo",
  "mover",
  "mpadded",
  "mprescripts",
  "mroot",
  "mrow",
  "ms",
  "mspace",
  "msqrt",
  "mstyle",
  "msub",
  "msup",
  "msubsup",
  "mtable",
  "mtd",
  "mtext",
  "mtr",
  "munder",
  "munderover",
  "none",
  "semantics",
  "path",
  "svg",
];
const sanitizedHtmlOptions = {
  allowedTags: [...sanitizeHtml.defaults.allowedTags, "img", ...katexMathTags],
  allowedAttributes: {
    ...sanitizeHtml.defaults.allowedAttributes,
    "*": [
      ...(sanitizeHtml.defaults.allowedAttributes["*"] ?? []),
      "aria-hidden",
      "class",
      "style",
    ],
    annotation: ["encoding"],
    math: ["display", "xmlns"],
    path: ["d"],
    svg: [
      "height",
      "preserveAspectRatio",
      "preserveaspectratio",
      "viewBox",
      "viewbox",
      "width",
      "xmlns",
    ],
  },
};

function getCurrentMonthYear() {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
  }).format(new Date());
}

function injectTrackingScript(html) {
  if (isDevelopment) {
    return html;
  }

  if (html.includes("https://tracking.ewanfabiani.com/script.js")) {
    return html;
  }

  return html.replace("</head>", `${trackingScript}\n  </head>`);
}

function escapeXml(value) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&apos;",
    };
    return entities[character];
  });
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

// Fills __PLACEHOLDER__ tokens in a single pass. Using a replacer function
// means `$` sequences in values are inserted literally, and inserted values
// are never rescanned for further placeholders.
function fillTemplate(template, values) {
  return template.replace(/__([A-Z]+(?:_[A-Z]+)*)__/g, (match, key) =>
    Object.hasOwn(values, key) ? values[key] : match,
  );
}

function safeDecodeURIComponent(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

function sanitizeMarkdownHtml(html) {
  return sanitizeHtml(html, sanitizedHtmlOptions);
}

function renderRecentPosts(posts) {
  const recentPosts = posts.slice(0, 4);
  const items = recentPosts.map((post) => {
    const date = post.date ? `${escapeHtml(post.date)} ` : "";
    const href = `/blog/${encodeURIComponent(post.slug)}/`;
    return `<li>${date}<a href="${escapeHtml(href)}">${escapeHtml(post.title)}</a></li>`;
  });

  return items.join("\n        ");
}

function renderBlogPosts(posts) {
  if (posts.length === 0) {
    return "<p class=\"blog-status\">No posts yet. I'm probably still hypnotized by the blinking cursor.</p>";
  }

  return posts
    .map((post) => {
      const href = `/blog/${encodeURIComponent(post.slug)}/`;
      const date = post.date
        ? `<p class="blog-date">${escapeHtml(post.date)}</p>`
        : "";
      return `<article class="blog-post">
        <h2><a href="${escapeHtml(href)}">${escapeHtml(post.title)}</a></h2>
        ${date}
        <p class="blog-excerpt">${escapeHtml(post.excerpt)}</p>
        <a class="blog-read-more" href="${escapeHtml(href)}">Read post</a>
      </article>`;
    })
    .join("\n");
}

function renderProjects(projects) {
  if (projects.length === 0) {
    return '<p class="blog-status">No projects have been added yet. Check back soon.</p>';
  }

  return projects
    .map(
      (project) => `<article class="blog-post">
        <h2><a href="/projects/${encodeURIComponent(project.slug)}/">${escapeHtml(project.title)}</a></h2>
        <p class="blog-excerpt">${escapeHtml(project.description)}</p>
        <a class="blog-read-more" href="/projects/${encodeURIComponent(project.slug)}/">Read project</a>
      </article>`,
    )
    .join("\n");
}

function renderFeaturedProjects(projects) {
  const featuredProjects = featuredProjectFilenames
    .map((filename) => projects.find((project) => project.filename === filename))
    .filter(Boolean);

  if (featuredProjects.length === 0) {
    return "<li>No featured projects yet.</li>";
  }

  return featuredProjects
    .map(
      (project) => `<li>
          <a href="/projects/${encodeURIComponent(project.slug)}/">${escapeHtml(project.title)}</a>:
          ${escapeHtml(project.description)}
        </li>`,
    )
    .join("\n        ");
}

function renderProjectLinks(links) {
  if (links.length === 0) {
    return "";
  }

  return `<nav class="project-links" aria-label="Project links">
    ${links
      .map(
        (link) =>
          `<a href="${escapeHtml(link.url)}">${escapeHtml(link.label)} →</a>`,
      )
      .join("\n    ")}
  </nav>`;
}

function renderSitemap(posts, projects) {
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

async function serveNotFound(response) {
  try {
    const template = await readFile(path.join(root, "404.html"), "utf8");
    const message =
      notFoundMessages[Math.floor(Math.random() * notFoundMessages.length)];
    const body = fillTemplate(template, {
      NOT_FOUND_MESSAGE: escapeHtml(message),
    });
    response.writeHead(404, {
      "Content-Type": mimeTypes[".html"],
      "X-Content-Type-Options": "nosniff",
    });
    response.end(injectTrackingScript(body));
  } catch (error) {
    console.error("Failed to render 404 page:", error);
    response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Unable to load 404 page.");
  }
}

function getFrontmatter(markdown) {
  const match = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!match) {
    return { markdown, title: undefined, date: undefined, draft: false, links: [] };
  }

  const field = (name) =>
    match[1].match(new RegExp(`^${name}:\\s*(.+)\\s*$`, "m"))?.[1]
      ?.replace(/^(["'])(.*)\1$/, "$2");
  const links = [];
  const linkPattern =
    /^\s*-\s*label:\s*["']?([^"'\r\n]+)["']?\s*\r?\n\s*url:\s*["']?(https?:\/\/[^"'\s]+)["']?\s*$/gm;
  for (const linkMatch of match[1].matchAll(linkPattern)) {
    links.push({ label: linkMatch[1].trim(), url: linkMatch[2] });
  }

  return {
    markdown: markdown.slice(match[0].length),
    title: field("title"),
    date: field("date"),
    description: field("description"),
    draft: field("draft")?.trim().toLowerCase() === "true",
    links,
  };
}

// Drafts are hidden everywhere in production (listings, sitemap, RSS and
// direct URLs) and shown with a [DRAFT] marker in development.
function applyDraftVisibility(entries) {
  if (!isDevelopment) {
    return entries.filter((entry) => !entry.draft);
  }
  return entries.map((entry) =>
    entry.draft ? { ...entry, title: `[DRAFT] ${entry.title}` } : entry,
  );
}

async function getProjects() {
  const entries = await readdir(projectsDirectory, { withFileTypes: true });
  const filenames = entries
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".md"))
    .map((entry) => entry.name);

  const projects = await Promise.all(
    filenames.map(async (filename) => {
      const source = await readFile(path.join(projectsDirectory, filename), "utf8");
      const { markdown, title, description, date, draft, links } =
        getFrontmatter(source);
      const heading = markdown.match(/^\s*#\s+(.+)\s*(?:\r?\n|$)/);
      const projectTitle = title ?? heading?.[1] ?? filename.slice(0, -3);
      const content = heading?.[1] === projectTitle
        ? markdown.slice(heading[0].length).trimStart()
        : markdown;
      const html = sanitizeMarkdownHtml(await marked.parse(content));
      const excerptText = sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} })
        .replace(/\s+/g, " ")
        .trim();

      return {
        filename,
        slug: filename.slice(0, -3),
        title: projectTitle,
        date: date ?? "",
        description:
          description ??
          (excerptText.length > 200
            ? `${excerptText.slice(0, 197).trimEnd()}...`
            : excerptText),
        draft,
        links,
        html,
      };
    }),
  );

  return applyDraftVisibility(
    projects.sort((left, right) => left.title.localeCompare(right.title)),
  );
}

async function getPosts() {
  const entries = await readdir(blogDirectory, { withFileTypes: true });
  const filenames = entries
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".md"))
    .map((entry) => entry.name);

  const posts = await Promise.all(
    filenames.map(async (filename) => {
      const source = await readFile(path.join(blogDirectory, filename), "utf8");
      const { markdown, title, date, draft } = getFrontmatter(source);
      const heading = markdown.match(/^\s*#\s+(.+)\s*(?:\r?\n|$)/);
      const postTitle = title ?? heading?.[1] ?? filename.slice(0, -3);
      const postMarkdown =
        heading?.[1] === postTitle
          ? markdown.slice(heading[0].length).trimStart()
          : markdown;
      const html = sanitizeMarkdownHtml(await marked.parse(postMarkdown));
      const excerptText = sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} })
        .replace(/\s+/g, " ")
        .trim();

      return {
        slug: filename.slice(0, -3),
        title: postTitle,
        date: date ?? "",
        excerpt:
          excerptText.length > 200
            ? `${excerptText.slice(0, 197).trimEnd()}...`
            : excerptText,
        draft,
        html,
      };
    }),
  );

  return applyDraftVisibility(
    posts.sort(
      (left, right) =>
        right.date.localeCompare(left.date) || left.title.localeCompare(right.title),
    ),
  );
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url, "http://localhost");

  // Node omits the body automatically for HEAD responses.
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, {
      Allow: "GET, HEAD",
      "Content-Type": "text/plain; charset=utf-8",
    });
    response.end("Method not allowed");
    return;
  }

  if (url.pathname === "/blog") {
    response.writeHead(301, { Location: `/blog/${url.search}` });
    response.end();
    return;
  }

  if (url.pathname === "/papers") {
    response.writeHead(301, { Location: `/papers/${url.search}` });
    response.end();
    return;
  }

  if (url.pathname === "/sitemap.xml") {
    try {
      const [posts, projects] = await Promise.all([getPosts(), getProjects()]);
      response.writeHead(200, {
        "Content-Type": "application/xml; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
      });
      response.end(renderSitemap(posts, projects));
    } catch (error) {
      console.error("Failed to render sitemap:", error);
      response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Unable to load sitemap.");
    }
    return;
  }

  if (url.pathname === "/feed.xml") {
    try {
      const posts = await getPosts();
      response.writeHead(200, {
        "Content-Type": "application/rss+xml; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
      });
      response.end(renderRss(posts));
    } catch (error) {
      console.error("Failed to render RSS feed:", error);
      response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Unable to load RSS feed.");
    }
    return;
  }

  if (url.pathname === "/static") {
    response.writeHead(301, { Location: `/static/${url.search}` });
    response.end();
    return;
  }

  if (url.pathname.startsWith("/static/")) {
    const relativePath = safeDecodeURIComponent(
      url.pathname.slice("/static/".length),
    );
    if (relativePath === null) {
      await serveNotFound(response);
      return;
    }

    const filePath = path.resolve(staticDirectory, relativePath);
    const relativeFilePath = path.relative(staticDirectory, filePath);
    if (
      !relativeFilePath ||
      relativeFilePath === ".." ||
      relativeFilePath.startsWith(`..${path.sep}`) ||
      path.isAbsolute(relativeFilePath) ||
      relativeFilePath.split(path.sep).some((segment) => segment.startsWith("."))
    ) {
      await serveNotFound(response);
      return;
    }

    try {
      const fileInfo = await stat(filePath);
      if (!fileInfo.isFile()) {
        await serveNotFound(response);
        return;
      }

      const body = await readFile(filePath);
      response.writeHead(200, {
        "Content-Type":
          mimeTypes[path.extname(filePath).toLowerCase()] ??
          "application/octet-stream",
        "X-Content-Type-Options": "nosniff",
      });
      response.end(body);
    } catch (error) {
      if (error.code === "ENOENT") {
        await serveNotFound(response);
        return;
      }
      console.error(`Failed to serve static asset ${url.pathname}:`, error);
      response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Unable to load static asset.");
    }
    return;
  }

  if (url.pathname === "/katex.min.css") {
    try {
      const css = await readFile(path.join(katexDirectory, "katex.min.css"), "utf8");
      response.writeHead(200, {
        "Content-Type": mimeTypes[".css"],
        "X-Content-Type-Options": "nosniff",
      });
      response.end(css.replaceAll("url(fonts/", "url(/katex-fonts/"));
    } catch (error) {
      console.error("Failed to serve KaTeX stylesheet:", error);
      response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Unable to load KaTeX stylesheet.");
    }
    return;
  }

  if (url.pathname.startsWith("/katex-fonts/")) {
    const filename = path.basename(url.pathname);
    const filePath = path.join(katexDirectory, "fonts", filename);
    if (filename !== url.pathname.slice("/katex-fonts/".length)) {
      await serveNotFound(response);
      return;
    }

    try {
      const body = await readFile(filePath);
      response.writeHead(200, {
        "Content-Type": mimeTypes[path.extname(filePath)] ?? "application/octet-stream",
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      });
      response.end(body);
    } catch (error) {
      console.error(`Failed to serve ${url.pathname}:`, error);
      await serveNotFound(response);
    }
    return;
  }

  if (url.pathname === "/" || url.pathname === "/index.html") {
    try {
      const [template, posts, projects] = await Promise.all([
        readFile(path.join(root, "index.html"), "utf8"),
        getPosts(),
        getProjects(),
      ]);
      const body = fillTemplate(template, {
        RECENT_POSTS: renderRecentPosts(posts),
        FEATURED_PROJECTS: renderFeaturedProjects(projects),
        CURRENT_MONTH_YEAR: getCurrentMonthYear(),
      });
      response.writeHead(200, {
        "Content-Type": mimeTypes[".html"],
        "X-Content-Type-Options": "nosniff",
      });
      response.end(injectTrackingScript(body));
    } catch (error) {
      console.error("Failed to render homepage:", error);
      response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Unable to load homepage.");
    }
    return;
  }

  if (url.pathname === "/projects") {
    response.writeHead(301, { Location: `/projects/${url.search}` });
    response.end();
    return;
  }

  if (url.pathname === "/papers/" || url.pathname === "/papers/index.html") {
    if (url.pathname === "/papers/index.html") {
      response.writeHead(301, { Location: `/papers/${url.search}` });
      response.end();
      return;
    }

    try {
      const body = await readFile(
        path.join(papersDirectory, "index.html"),
        "utf8",
      );
      response.writeHead(200, {
        "Content-Type": mimeTypes[".html"],
        "X-Content-Type-Options": "nosniff",
      });
      response.end(injectTrackingScript(body));
    } catch (error) {
      console.error("Failed to render papers index:", error);
      response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Unable to load papers index.");
    }
    return;
  }

  if (url.pathname === "/projects/" || url.pathname === "/projects/index.html") {
    if (url.pathname === "/projects/index.html") {
      response.writeHead(301, { Location: `/projects/${url.search}` });
      response.end();
      return;
    }

    try {
      const [template, projects] = await Promise.all([
        readFile(path.join(projectsDirectory, "index.html"), "utf8"),
        getProjects(),
      ]);
      const body = fillTemplate(template, { PROJECTS: renderProjects(projects) });
      response.writeHead(200, {
        "Content-Type": mimeTypes[".html"],
        "X-Content-Type-Options": "nosniff",
      });
      response.end(injectTrackingScript(body));
    } catch (error) {
      console.error("Failed to render projects index:", error);
      response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Unable to load projects index.");
    }
    return;
  }

  const projectPageMatch = url.pathname.match(/^\/projects\/([^/]+)\/?$/);
  if (projectPageMatch) {
    try {
      const slug = safeDecodeURIComponent(projectPageMatch[1]);
      if (slug === null) {
        await serveNotFound(response);
        return;
      }
      if (!url.pathname.endsWith("/")) {
        response.writeHead(301, {
          Location: `/projects/${encodeURIComponent(slug)}/${url.search}`,
        });
        response.end();
        return;
      }

      const project = (await getProjects()).find((entry) => entry.slug === slug);
      if (!project) {
        await serveNotFound(response);
        return;
      }

      const template = await readFile(path.join(projectsDirectory, "project.html"), "utf8");
      const publishedMeta = project.date
        ? `<meta property="article:published_time" content="${escapeHtml(project.date)}" />`
        : "";
      const body = fillTemplate(template, {
        CANONICAL_URL: `${canonicalOrigin}/projects/${encodeURIComponent(slug)}/`,
        PROJECT_TITLE: escapeHtml(project.title),
        PROJECT_DESCRIPTION: escapeHtml(project.description),
        PROJECT_PUBLISHED_META: publishedMeta,
        PROJECT_LINKS: renderProjectLinks(project.links),
        PROJECT_CONTENT: project.html,
      });
      response.writeHead(200, {
        "Content-Type": mimeTypes[".html"],
        "X-Content-Type-Options": "nosniff",
      });
      response.end(injectTrackingScript(body));
    } catch (error) {
      console.error("Failed to serve project:", error);
      response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Unable to load project.");
    }
    return;
  }

  if (url.pathname === "/blog/" || url.pathname === "/blog/index.html") {
    if (url.pathname === "/blog/index.html") {
      response.writeHead(301, { Location: `/blog/${url.search}` });
      response.end();
      return;
    }

    try {
      const [template, posts] = await Promise.all([
        readFile(path.join(blogDirectory, "index.html"), "utf8"),
        getPosts(),
      ]);
      const body = fillTemplate(template, { BLOG_POSTS: renderBlogPosts(posts) });
      response.writeHead(200, {
        "Content-Type": mimeTypes[".html"],
        "X-Content-Type-Options": "nosniff",
      });
      response.end(injectTrackingScript(body));
    } catch (error) {
      console.error("Failed to render blog index:", error);
      response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Unable to load blog index.");
    }
    return;
  }

  const postPageMatch = url.pathname.match(/^\/blog\/([^/]+)\/?$/);
  if (postPageMatch) {
    try {
      const slug = safeDecodeURIComponent(postPageMatch[1]);
      if (slug === null) {
        await serveNotFound(response);
        return;
      }
      if (!url.pathname.endsWith("/")) {
        response.writeHead(301, {
          Location: `/blog/${encodeURIComponent(slug)}/${url.search}`,
        });
        response.end();
        return;
      }

      const post = (await getPosts()).find((entry) => entry.slug === slug);
      if (!post) {
        await serveNotFound(response);
        return;
      }
      const template = await readFile(path.join(blogDirectory, "post.html"), "utf8");
      const canonicalUrl = `${canonicalOrigin}/blog/${encodeURIComponent(slug)}/`;
      const dateMarkup = post.date
        ? `<p class="blog-date">${escapeHtml(post.date)}</p>`
        : "";
      const publishedMeta = post.date
        ? `<meta property="article:published_time" content="${escapeHtml(post.date)}" />`
        : "";
      const body = fillTemplate(template, {
        CANONICAL_URL: canonicalUrl,
        POST_TITLE: escapeHtml(post.title),
        POST_DESCRIPTION: escapeHtml(post.excerpt),
        POST_PUBLISHED_META: publishedMeta,
        POST_DATE: dateMarkup,
        POST_CONTENT: post.html,
      });
      response.writeHead(200, {
        "Content-Type": mimeTypes[".html"],
        "X-Content-Type-Options": "nosniff",
      });
      response.end(injectTrackingScript(body));
    } catch (error) {
      console.error("Failed to serve blog post:", error);
      response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Unable to load blog post.");
    }
    return;
  }

  const filePath = staticFiles.get(url.pathname);
  if (!filePath) {
    await serveNotFound(response);
    return;
  }

  try {
    const body = await readFile(filePath);
    const headers = {
      "Content-Type": mimeTypes[path.extname(filePath)],
      "X-Content-Type-Options": "nosniff",
    };
    if (path.extname(filePath) === ".woff2") {
      headers["Cache-Control"] = "public, max-age=31536000, immutable";
    }
    response.writeHead(200, {
      ...headers,
    });
    response.end(body);
  } catch (error) {
    console.error(`Failed to serve ${url.pathname}:`, error);
    response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Unable to load page.");
  }
});

const port = Number(process.env.PORT ?? 3000);
server.on("error", (error) => {
  console.error("Blog server failed to start:", error);
  process.exitCode = 1;
});
server.listen(port, () => {
  console.log(`Portfolio available at http://localhost:${port}`);
});
