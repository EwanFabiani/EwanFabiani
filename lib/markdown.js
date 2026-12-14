import { marked } from "marked";
import markedKatex from "marked-katex-extension";
import sanitizeHtml from "sanitize-html";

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

export async function renderMarkdown(markdown) {
  return sanitizeHtml(await marked.parse(markdown), sanitizedHtmlOptions);
}

export function toPlainText(html) {
  return sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} })
    .replace(/\s+/g, " ")
    .trim();
}

export function getFrontmatter(markdown) {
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
    authors: field("authors"),
    publication: field("publication"),
    year: field("year"),
    draft: field("draft")?.trim().toLowerCase() === "true",
    links,
  };
}
