import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  blogDirectory,
  canonicalOrigin,
  papersDirectory,
  projectsDirectory,
  root,
} from "./config.js";
import { getPapers, getPosts, getProjects } from "./content.js";
import {
  escapeHtml,
  fillTemplate,
  getCurrentMonthYear,
  safeDecodeURIComponent,
} from "./html.js";
import {
  renderBlogPosts,
  renderDateParagraph,
  renderFeaturedPapers,
  renderFeaturedProjects,
  renderLinks,
  renderPapers,
  renderProjects,
  renderPublishedMeta,
  renderRecentPosts,
} from "./render.js";
import { redirect, sendHtml, sendServerError, serveNotFound } from "./respond.js";

// Each collection is a folder of Markdown files with an index.html listing
// template and an entry template, served at /<name>/ and /<name>/<slug>/.
// `label`/`entryLabel` only appear in error logs and 500 messages.
export const collections = [
  {
    name: "papers",
    directory: papersDirectory,
    load: getPapers,
    label: "papers index",
    listing: (papers) => ({ PAPERS: renderPapers(papers) }),
    entryLabel: "paper",
    entryTemplate: "paper.html",
    entryFields: (paper) => ({
      PAPER_TITLE: escapeHtml(paper.title),
      PAPER_DESCRIPTION: escapeHtml(paper.description),
      PAPER_CITATION: escapeHtml(paper.citation),
      PAPER_LINKS: renderLinks(paper.links, "Paper links"),
      PAPER_CONTENT: paper.html,
    }),
  },
  {
    name: "projects",
    directory: projectsDirectory,
    load: getProjects,
    label: "projects index",
    listing: (projects) => ({ PROJECTS: renderProjects(projects) }),
    entryLabel: "project",
    entryTemplate: "project.html",
    entryFields: (project) => ({
      PROJECT_TITLE: escapeHtml(project.title),
      PROJECT_DESCRIPTION: escapeHtml(project.description),
      PROJECT_PUBLISHED_META: renderPublishedMeta(project.date),
      PROJECT_LINKS: renderLinks(project.links, "Project links"),
      PROJECT_CONTENT: project.html,
    }),
  },
  {
    name: "blog",
    directory: blogDirectory,
    load: getPosts,
    label: "blog index",
    listing: (posts) => ({ BLOG_POSTS: renderBlogPosts(posts) }),
    entryLabel: "blog post",
    entryTemplate: "post.html",
    entryFields: (post) => ({
      POST_TITLE: escapeHtml(post.title),
      POST_DESCRIPTION: escapeHtml(post.excerpt),
      POST_PUBLISHED_META: renderPublishedMeta(post.date),
      POST_DATE: renderDateParagraph(post.date),
      POST_CONTENT: post.html,
    }),
  },
];

export async function serveHomepage(response) {
  try {
    const [template, posts, projects, papers] = await Promise.all([
      readFile(path.join(root, "index.html"), "utf8"),
      getPosts(),
      getProjects(),
      getPapers(),
    ]);
    const body = fillTemplate(template, {
      RECENT_POSTS: renderRecentPosts(posts),
      FEATURED_PROJECTS: renderFeaturedProjects(projects),
      FEATURED_PAPERS: renderFeaturedPapers(papers),
      CURRENT_MONTH_YEAR: getCurrentMonthYear(),
    });
    sendHtml(response, body);
  } catch (error) {
    console.error("Failed to render homepage:", error);
    sendServerError(response, "Unable to load homepage.");
  }
}

// /<name>/ (and /<name>/index.html, which redirects to it).
export async function serveCollectionIndex(collection, url, response) {
  if (url.pathname.endsWith("/index.html")) {
    redirect(response, `/${collection.name}/${url.search}`);
    return;
  }

  try {
    const [template, entries] = await Promise.all([
      readFile(path.join(collection.directory, "index.html"), "utf8"),
      collection.load(),
    ]);
    sendHtml(response, fillTemplate(template, collection.listing(entries)));
  } catch (error) {
    console.error(`Failed to render ${collection.label}:`, error);
    sendServerError(response, `Unable to load ${collection.label}.`);
  }
}

// /<name>/<slug>/ (without the trailing slash, redirects to it).
export async function serveCollectionEntry(collection, encodedSlug, url, response) {
  try {
    const slug = safeDecodeURIComponent(encodedSlug);
    if (slug === null) {
      await serveNotFound(response);
      return;
    }
    const entryPath = `/${collection.name}/${encodeURIComponent(slug)}/`;
    if (!url.pathname.endsWith("/")) {
      redirect(response, `${entryPath}${url.search}`);
      return;
    }

    const entry = (await collection.load()).find((candidate) => candidate.slug === slug);
    if (!entry) {
      await serveNotFound(response);
      return;
    }

    const template = await readFile(
      path.join(collection.directory, collection.entryTemplate),
      "utf8",
    );
    const body = fillTemplate(template, {
      CANONICAL_URL: `${canonicalOrigin}${entryPath}`,
      ...collection.entryFields(entry),
    });
    sendHtml(response, body);
  } catch (error) {
    console.error(`Failed to serve ${collection.entryLabel}:`, error);
    sendServerError(response, `Unable to load ${collection.entryLabel}.`);
  }
}
