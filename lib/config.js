import path from "node:path";
import { fileURLToPath } from "node:url";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const isDevelopment =
  process.argv.includes("--dev") || process.env.NODE_ENV === "development";
export const blogDirectory = path.join(root, "blog");
export const katexDirectory = path.join(root, "node_modules", "katex", "dist");
export const papersDirectory = path.join(root, "papers");
export const projectsDirectory = path.join(root, "projects");
export const staticDirectory = path.join(root, "static");
export const canonicalOrigin = "https://ewanfabiani.com";
export const siteDescription =
  "Ewan Fabiani's personal website featuring software projects, technical writing, and developer experiences.";
export const notFoundMessages = [
  "This page was never ratified by the RFC committee.",
  "Congratulations, you found an undocumented endpoint.",
  "This URL has been deprecated due to lack of funding.",
  "Page not found. Maybe it's still \"coming soon\".",
  "Have you tried turning the internet off and on again?",
  "This endpoint has gone to touch grass.",
];
export const featuredProjectFilenames = ["d5-crypto.md", "cighty.md"];
export const featuredPaperFilenames = ["post-quantum-wireguard.md", "less-is-more.md"];
export const staticFiles = new Map([
  ["/fonts/IBMPlexMono-Italic.woff2", path.join(root, "fonts", "IBMPlexMono-Italic.woff2")],
  ["/fonts/IBMPlexMono-Regular.woff2", path.join(root, "fonts", "IBMPlexMono-Regular.woff2")],
  ["/fonts/IBMPlexMono-SemiBold.woff2", path.join(root, "fonts", "IBMPlexMono-SemiBold.woff2")],
  ["/robots.txt", path.join(root, "robots.txt")],
  ["/style.css", path.join(root, "style.css")],
]);
export const mimeTypes = {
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
