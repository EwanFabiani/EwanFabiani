import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { katexDirectory, mimeTypes, staticDirectory, staticFiles } from "./config.js";
import { safeDecodeURIComponent } from "./html.js";
import { sendServerError, serveNotFound } from "./respond.js";

// Anything under /static/, except dotfiles and paths that escape the folder.
export async function serveStaticAsset(url, response) {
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
    sendServerError(response, "Unable to load static asset.");
  }
}

// KaTeX's stylesheet, with its font URLs pointed at /katex-fonts/.
export async function serveKatexStylesheet(response) {
  try {
    const css = await readFile(path.join(katexDirectory, "katex.min.css"), "utf8");
    response.writeHead(200, {
      "Content-Type": mimeTypes[".css"],
      "X-Content-Type-Options": "nosniff",
    });
    response.end(css.replaceAll("url(fonts/", "url(/katex-fonts/"));
  } catch (error) {
    console.error("Failed to serve KaTeX stylesheet:", error);
    sendServerError(response, "Unable to load KaTeX stylesheet.");
  }
}

export async function serveKatexFont(url, response) {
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
    // A missing font is an ordinary 404; only log unexpected failures.
    if (error.code !== "ENOENT") {
      console.error(`Failed to serve ${url.pathname}:`, error);
    }
    await serveNotFound(response);
  }
}

// The fixed list of root files (fonts, robots.txt, style.css); anything else
// is a 404.
export async function serveRootFile(url, response) {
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
    response.writeHead(200, headers);
    response.end(body);
  } catch (error) {
    console.error(`Failed to serve ${url.pathname}:`, error);
    sendServerError(response, "Unable to load page.");
  }
}
