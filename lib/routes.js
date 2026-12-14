import {
  serveKatexFont,
  serveKatexStylesheet,
  serveRootFile,
  serveStaticAsset,
} from "./assets.js";
import { serveFeed, serveSitemap } from "./feeds.js";
import {
  collections,
  serveCollectionEntry,
  serveCollectionIndex,
  serveHomepage,
} from "./pages.js";
import { redirect, sendServerError } from "./respond.js";

const exact = (...pathnames) => (pathname) => pathnames.includes(pathname);
const prefix = (start) => (pathname) => pathname.startsWith(start);

// Checked in order; the first route whose `match` returns something truthy
// handles the request. Anything unmatched falls through to serveRootFile.
const routes = [
  // Bare folder paths redirect to the trailing-slash form, keeping the query.
  ...["/blog", "/papers", "/projects", "/static"].map((pathname) => ({
    match: exact(pathname),
    handle: ({ url, response }) => redirect(response, `${pathname}/${url.search}`),
  })),
  { match: exact("/sitemap.xml"), handle: ({ response }) => serveSitemap(response) },
  { match: exact("/feed.xml"), handle: ({ response }) => serveFeed(response) },
  { match: prefix("/static/"), handle: ({ url, response }) => serveStaticAsset(url, response) },
  { match: exact("/katex.min.css"), handle: ({ response }) => serveKatexStylesheet(response) },
  { match: prefix("/katex-fonts/"), handle: ({ url, response }) => serveKatexFont(url, response) },
  {
    match: exact("/index.html"),
    handle: ({ url, response }) => redirect(response, `/${url.search}`),
  },
  { match: exact("/"), handle: ({ response }) => serveHomepage(response) },
  ...collections.flatMap((collection) => {
    const entryPattern = new RegExp(`^/${collection.name}/([^/]+)/?$`);
    return [
      {
        match: exact(`/${collection.name}/`, `/${collection.name}/index.html`),
        handle: ({ url, response }) => serveCollectionIndex(collection, url, response),
      },
      {
        match: (pathname) => pathname.match(entryPattern),
        handle: ({ url, response, match }) =>
          serveCollectionEntry(collection, match[1], url, response),
      },
    ];
  }),
];

// Any error that escapes a handler would otherwise be an unhandled rejection,
// which takes the whole server down.
export async function handleRequest(request, response) {
  try {
    await routeRequest(request, response);
  } catch (error) {
    console.error(`Unhandled error for ${request.url}:`, error);
    if (response.headersSent) {
      response.destroy();
    } else {
      sendServerError(response, "Internal server error.");
    }
  }
}

async function routeRequest(request, response) {
  // `new URL` throws for some request targets, e.g. "//" (an empty host).
  let url;
  try {
    url = new URL(request.url, "http://localhost");
  } catch {
    response.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Bad request");
    return;
  }

  // Node omits the body automatically for HEAD responses.
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, {
      Allow: "GET, HEAD",
      "Content-Type": "text/plain; charset=utf-8",
    });
    response.end("Method not allowed");
    return;
  }

  for (const route of routes) {
    const match = route.match(url.pathname);
    if (match) {
      await route.handle({ url, response, match });
      return;
    }
  }

  await serveRootFile(url, response);
}
