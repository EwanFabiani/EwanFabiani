import { readFile } from "node:fs/promises";
import path from "node:path";
import { mimeTypes, notFoundMessages, root } from "./config.js";
import { escapeHtml, fillTemplate, injectTrackingScript } from "./html.js";

export function sendHtml(response, body, status = 200) {
  response.writeHead(status, {
    "Content-Type": mimeTypes[".html"],
    "X-Content-Type-Options": "nosniff",
  });
  response.end(injectTrackingScript(body));
}

export function sendServerError(response, message) {
  response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
  response.end(message);
}

export function redirect(response, location) {
  response.writeHead(301, { Location: location });
  response.end();
}

export async function serveNotFound(response) {
  try {
    const template = await readFile(path.join(root, "404.html"), "utf8");
    const message =
      notFoundMessages[Math.floor(Math.random() * notFoundMessages.length)];
    const body = fillTemplate(template, {
      NOT_FOUND_MESSAGE: escapeHtml(message),
    });
    sendHtml(response, body, 404);
  } catch (error) {
    console.error("Failed to render 404 page:", error);
    sendServerError(response, "Unable to load 404 page.");
  }
}
