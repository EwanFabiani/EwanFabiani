import { featuredPaperFilenames, featuredProjectFilenames } from "./config.js";
import { escapeHtml } from "./html.js";

// Entries listed in `filenames`, in that order, skipping any that are missing
// (or hidden as drafts).
function pickFeatured(entries, filenames) {
  return filenames
    .map((filename) => entries.find((entry) => entry.filename === filename))
    .filter(Boolean);
}

export function renderDateParagraph(date) {
  return date ? `<p class="blog-date">${escapeHtml(date)}</p>` : "";
}

export function renderPublishedMeta(date) {
  return date
    ? `<meta property="article:published_time" content="${escapeHtml(date)}" />`
    : "";
}

export function renderRecentPosts(posts) {
  const recentPosts = posts.slice(0, 4);
  const items = recentPosts.map((post) => {
    const date = post.date ? `${escapeHtml(post.date)} ` : "";
    const href = `/blog/${encodeURIComponent(post.slug)}/`;
    return `<li>${date}<a href="${escapeHtml(href)}">${escapeHtml(post.title)}</a></li>`;
  });

  return items.join("\n        ");
}

export function renderBlogPosts(posts) {
  if (posts.length === 0) {
    return "<p class=\"blog-status\">No posts yet. I'm probably still hypnotized by the blinking cursor.</p>";
  }

  return posts
    .map((post) => {
      const href = `/blog/${encodeURIComponent(post.slug)}/`;
      const date = renderDateParagraph(post.date);
      return `<article class="blog-post">
        <h2><a href="${escapeHtml(href)}">${escapeHtml(post.title)}</a></h2>
        ${date}
        <p class="blog-excerpt">${escapeHtml(post.excerpt)}</p>
        <a class="blog-read-more" href="${escapeHtml(href)}">Read post</a>
      </article>`;
    })
    .join("\n");
}

export function renderProjects(projects) {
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

export function renderFeaturedProjects(projects) {
  const featuredProjects = pickFeatured(projects, featuredProjectFilenames);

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

export function renderPapers(papers) {
  if (papers.length === 0) {
    return '<p class="blog-status">No recommended papers yet.</p>';
  }

  return papers
    .map((paper) => {
      const citation = paper.citation
        ? `<p class="blog-date">${escapeHtml(paper.citation)}</p>`
        : "";
      return `<article class="blog-post">
        <h2><a href="/papers/${encodeURIComponent(paper.slug)}/">${escapeHtml(paper.title)}</a></h2>
        ${citation}
        <p class="blog-excerpt">${escapeHtml(paper.description)}</p>
        <a class="blog-read-more" href="/papers/${encodeURIComponent(paper.slug)}/">Read paper</a>
      </article>`;
    })
    .join("\n");
}

export function renderFeaturedPapers(papers) {
  const featuredPapers = pickFeatured(papers, featuredPaperFilenames);

  if (featuredPapers.length === 0) {
    return "<li>No featured papers yet.</li>";
  }

  return featuredPapers
    .map((paper) => {
      const year = paper.year ? ` (${escapeHtml(paper.year)})` : "";
      return `<li>
          <a href="/papers/${encodeURIComponent(paper.slug)}/">${escapeHtml(paper.title)}</a>${year}<br />
          ${escapeHtml(paper.description)}
        </li>`;
    })
    .join("\n        ");
}

export function renderLinks(links, label) {
  if (links.length === 0) {
    return "";
  }

  return `<nav class="project-links" aria-label="${escapeHtml(label)}">
    ${links
      .map(
        (link) =>
          `<a href="${escapeHtml(link.url)}">${escapeHtml(link.label)} →</a>`,
      )
      .join("\n    ")}
  </nav>`;
}
