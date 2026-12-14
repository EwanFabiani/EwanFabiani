import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import {
  blogDirectory,
  isDevelopment,
  papersDirectory,
  projectsDirectory,
} from "./config.js";
import { getFrontmatter, renderMarkdown, toPlainText } from "./markdown.js";

const leadingHeadingPattern = /^\s*#\s+(.+)\s*(?:\r?\n|$)/;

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

function truncate(text) {
  return text.length > 200 ? `${text.slice(0, 197).trimEnd()}...` : text;
}

// Reads every .md file in a directory, renders it, and lets `toEntry` shape
// the result. The title comes from frontmatter, then a leading `# heading`,
// then the filename; a leading heading that repeats the title is dropped from
// the body so it isn't shown twice.
async function loadCollection(directory, toEntry, compare) {
  const directoryEntries = await readdir(directory, { withFileTypes: true });
  const filenames = directoryEntries
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".md"))
    .map((entry) => entry.name);

  const entries = await Promise.all(
    filenames.map(async (filename) => {
      const source = await readFile(path.join(directory, filename), "utf8");
      const frontmatter = getFrontmatter(source);
      const slug = filename.slice(0, -3);
      const heading = frontmatter.markdown.match(leadingHeadingPattern);
      const title = frontmatter.title ?? heading?.[1] ?? slug;
      const body =
        heading?.[1] === title
          ? frontmatter.markdown.slice(heading[0].length).trimStart()
          : frontmatter.markdown;
      const html = await renderMarkdown(body);
      const excerpt = truncate(toPlainText(html));

      return toEntry({ filename, slug, title, html, excerpt, frontmatter });
    }),
  );

  return applyDraftVisibility(entries.sort(compare));
}

export function getPosts() {
  return loadCollection(
    blogDirectory,
    ({ slug, title, html, excerpt, frontmatter }) => ({
      slug,
      title,
      date: frontmatter.date ?? "",
      excerpt,
      draft: frontmatter.draft,
      html,
    }),
    (left, right) =>
      right.date.localeCompare(left.date) || left.title.localeCompare(right.title),
  );
}

export function getProjects() {
  return loadCollection(
    projectsDirectory,
    ({ filename, slug, title, html, excerpt, frontmatter }) => ({
      filename,
      slug,
      title,
      date: frontmatter.date ?? "",
      description: frontmatter.description ?? excerpt,
      draft: frontmatter.draft,
      links: frontmatter.links,
      html,
    }),
    (left, right) => left.title.localeCompare(right.title),
  );
}

export function getPapers() {
  return loadCollection(
    papersDirectory,
    ({ filename, slug, title, html, excerpt, frontmatter }) => {
      const { authors, publication, year } = frontmatter;
      const publicationDetails = [publication, year ? `(${year})` : ""]
        .filter(Boolean)
        .join(" ");
      const citation = [authors, publicationDetails]
        .filter(Boolean)
        .map((part) => `${part}.`)
        .join(" ");

      return {
        filename,
        slug,
        title,
        description: frontmatter.description ?? excerpt,
        authors: authors ?? "",
        publication: publication ?? "",
        year: year ?? "",
        citation,
        draft: frontmatter.draft,
        links: frontmatter.links,
        html,
      };
    },
    (left, right) =>
      right.year.localeCompare(left.year) || left.title.localeCompare(right.title),
  );
}
