import { isDevelopment } from "./config.js";

const trackingScript = `    <script
      defer
      src="https://tracking.ewanfabiani.com/script.js"
      data-website-id="5664f9a9-0120-4e26-875c-c4cad0a2e5a4"
    ></script>`;

export function getCurrentMonthYear() {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
  }).format(new Date());
}

export function injectTrackingScript(html) {
  if (isDevelopment) {
    return html;
  }

  if (html.includes("https://tracking.ewanfabiani.com/script.js")) {
    return html;
  }

  return html.replace("</head>", `${trackingScript}\n  </head>`);
}

export function escapeXml(value) {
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

export function escapeHtml(value) {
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
export function fillTemplate(template, values) {
  return template.replace(/__([A-Z]+(?:_[A-Z]+)*)__/g, (match, key) =>
    Object.hasOwn(values, key) ? values[key] : match,
  );
}

export function safeDecodeURIComponent(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}
