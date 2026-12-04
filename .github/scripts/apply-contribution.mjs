/**
 * Turn an approved "[مشارکت]" issue into a page or a content file.
 *
 * The issue body was written by the Worker (takey-auth) and contains a JSON
 * block plus the proposal text. This script validates everything again,
 * escapes the markup, writes the page and updates contribute/published.json.
 * It runs only from the issues.labeled workflow, after the owner approved.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";

const PREFIX = "[مشارکت]";
const META_START = "<!-- takey-proposal";
const META_END = "takey-proposal -->";
const BODY_START = "<!-- takey-content:start -->";
const BODY_END = "<!-- takey-content:end -->";
const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{1,40}$/;
const AUTHOR_PATTERN = /^[A-Za-z0-9-]{1,39}$/;
const RESERVED = new Set(["pages", "content", "edits", "index", "assets", "auth"]);
const KINDS = {
  page: "صفحهٔ پیشنهادی",
  content: "محتوای تحلیلی",
  edit: "پیشنهاد ویرایش سایت",
};
const SITE = "https://taakeey.github.io";
const REPO = process.env.REPOSITORY || "TaaKeey/TaaKeey.github.io";

const fail = (message) => {
  console.error("::error::" + message);
  process.exit(1);
};

/* -------------------------------------------------------------- markdown */

function escapeHtml(value) {
  return String(value === undefined || value === null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function inline(text) {
  let out = escapeHtml(text);
  out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>");
  out = out.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
    '<a href="$2" rel="noopener nofollow">$1</a>'
  );
  return out;
}

function renderMarkdown(source) {
  const lines = String(source || "").replace(/\r\n/g, "\n").split("\n");
  const html = [];
  let list = null;
  let paragraph = [];
  let inCode = false;
  let code = [];

  const flushParagraph = () => {
    if (!paragraph.length) return;
    html.push("<p>" + inline(paragraph.join(" ")) + "</p>");
    paragraph = [];
  };
  const closeList = () => {
    if (!list) return;
    html.push("</" + list + ">");
    list = null;
  };

  for (const raw of lines) {
    const line = raw.replace(/\s+$/, "");
    if (/^```/.test(line)) {
      if (inCode) {
        html.push("<pre><code>" + escapeHtml(code.join("\n")) + "</code></pre>");
        code = [];
        inCode = false;
      } else {
        flushParagraph();
        closeList();
        inCode = true;
      }
      continue;
    }
    if (inCode) {
      code.push(raw);
      continue;
    }
    if (!line.trim()) {
      flushParagraph();
      closeList();
      continue;
    }
    const heading = /^(#{2,4})\s+(.*)$/.exec(line);
    if (heading) {
      flushParagraph();
      closeList();
      const level = heading[1].length;
      html.push("<h" + level + ">" + inline(heading[2]) + "</h" + level + ">");
      continue;
    }
    if (/^[-*]\s+/.test(line)) {
      flushParagraph();
      if (list !== "ul") {
        closeList();
        list = "ul";
        html.push("<ul>");
      }
      html.push("<li>" + inline(line.replace(/^[-*]\s+/, "")) + "</li>");
      continue;
    }
    if (/^\d+[.)]\s+/.test(line)) {
      flushParagraph();
      if (list !== "ol") {
        closeList();
        list = "ol";
        html.push("<ol>");
      }
      html.push("<li>" + inline(line.replace(/^\d+[.)]\s+/, "")) + "</li>");
      continue;
    }
    if (/^>\s?/.test(line)) {
      flushParagraph();
      closeList();
      html.push("<blockquote>" + inline(line.replace(/^>\s?/, "")) + "</blockquote>");
      continue;
    }
    if (/^(---|\*\*\*)$/.test(line.trim())) {
      flushParagraph();
      closeList();
      html.push("<hr>");
      continue;
    }
    paragraph.push(line.trim());
  }
  flushParagraph();
  closeList();
  if (inCode) html.push("<pre><code>" + escapeHtml(code.join("\n")) + "</code></pre>");
  return html.join("\n");
}

/* ---------------------------------------------------------------- read */

function readBlock(text, startMark, endMark) {
  const start = text.indexOf(startMark);
  const end = text.indexOf(endMark);
  if (start < 0 || end <= start) return "";
  return text.slice(start + startMark.length, end).replace(/^\n+|\n+$/g, "");
}

const issueBody = process.env.ISSUE_BODY || "";
const issueNumber = String(process.env.ISSUE_NUMBER || "").trim();
const issueAuthor = String(process.env.ISSUE_AUTHOR || "").trim();

if (!issueBody) fail("The issue body is empty.");
if (!/^[1-9][0-9]{0,9}$/.test(issueNumber)) fail("The issue number is invalid.");

let meta = null;
try {
  meta = JSON.parse(readBlock(issueBody, META_START, META_END).trim());
} catch (error) {
  meta = null;
}
if (!meta || !KINDS[meta.kind]) fail("The proposal metadata is missing or invalid.");

const slug = String(meta.slug || "");
if (!SLUG_PATTERN.test(slug) || RESERVED.has(slug)) fail("The proposal slug is invalid.");
// When the site creates the issue, the issue author is the site's account;
// the contributor is the author recorded in the metadata.
const author = String(meta.author || issueAuthor || "");
if (!AUTHOR_PATTERN.test(author)) fail("The proposal author is invalid.");
const title = String(meta.title || "").trim().slice(0, 90);
const summary = String(meta.summary || "").trim().slice(0, 220);
const content = readBlock(issueBody, BODY_START, BODY_END).replace(/\r\n/g, "\n").trim();
if (title.length < 6 || title.length > 90) fail("The proposal title is invalid.");
if (!summary || summary.length > 220) fail("The proposal summary is invalid.");
if (content.length < 120) fail("The proposal content is too short.");
if (content.length > 20000) fail("The proposal content is too long.");

/* --------------------------------------------------------------- write */

const kind = meta.kind;
let pagePath = "";
let liveUrl = "";
let item = null;

if (kind === "edit") {
  mkdirSync("contribute/edits", { recursive: true });
  const file = "contribute/edits/" + slug + ".md";
  const fileText = [
    "# " + title,
    "",
    "> پیشنهاد ویرایش سایت — نویسنده: @" + author + " — تأییدشده توسط مالک سایت.",
    "> این سند خودکار روی صفحهٔ اصلی اعمال نمی‌شود؛ مالک سایت آن را دستی در جای خودش می‌گذارد.",
    "",
    "## خلاصه",
    "",
    summary,
    "",
    "## متن پیشنهادی",
    "",
    content,
    "",
    "منبع: https://github.com/" + REPO + "/issues/" + issueNumber,
    "",
  ].join("\n");
  writeFileSync(file, fileText);
  pagePath = file;
  liveUrl = "https://github.com/" + REPO + "/blob/master/" + file;
  item = {
    slug,
    kind,
    kind_label: KINDS[kind],
    title,
    summary,
    author,
    url: "edits/" + slug + ".md",
    repo_url: "https://github.com/" + REPO + "/blob/master/" + file,
    issue: Number(issueNumber),
    applied_at: new Date().toISOString(),
  };
} else {
  const dir = "contribute/pages/" + slug;
  mkdirSync(dir, { recursive: true });
  const canonical = SITE + "/contribute/pages/" + slug + "/";
  const label = KINDS[kind];
  // The page is real content that the owner approved, so it is indexable and
  // carries its own Article data instead of only social tags.
  const articleJson = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Article",
    headline: title,
    description: summary,
    inLanguage: "fa-IR",
    datePublished: new Date().toISOString(),
    author: { "@type": "Person", name: author, url: "https://github.com/" + author },
    publisher: { "@id": SITE + "/#organization" },
    isPartOf: { "@id": SITE + "/#website" },
    mainEntityOfPage: canonical,
  }).replace(/</g, "\\u003c");
  const page = `<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#10120f">
<title>${escapeHtml(title)} | تا کی؟</title>
<meta name="description" content="${escapeHtml(summary)}">
<link rel="canonical" href="${canonical}">
<meta name="robots" content="index, follow, max-image-preview:large">
<script type="application/ld+json">
${articleJson}
</script>
<meta property="og:type" content="article">
<meta property="og:site_name" content="تا کی؟">
<meta property="og:locale" content="fa_IR">
<meta property="og:url" content="${canonical}">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(summary)}">
<meta property="og:image" content="${SITE}/assets/og.jpg">
<meta property="og:image:alt" content="نشان تا کی؟ (TaKey) روی پس‌زمینهٔ تیره">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escapeHtml(title)} | تا کی؟">
<meta name="twitter:description" content="${escapeHtml(summary)}">
<meta name="twitter:image" content="${SITE}/assets/og.jpg">
<meta name="twitter:image:alt" content="نشان تا کی؟ (TaKey)">
<link rel="icon" href="../../../favicon.svg" type="image/svg+xml">
<link rel="icon" sizes="32x32" href="../../../assets/icons/icon-32.png" type="image/png">
<link rel="apple-touch-icon" sizes="180x180" href="../../../assets/icons/icon-180.png">
<link rel="manifest" href="../../../manifest.webmanifest">
<link rel="stylesheet" href="../page.css">
</head>
<body><div class="wrap">
<header><a class="brand" href="../../../"><span class="brandmark">◈</span> تــا کِــی؟</a><a class="back" href="../../">مشارکت مردمی</a></header>
<main class="page">
<p class="eyebrow">${escapeHtml(label)} · مشارکت مردمی</p>
<h1>${escapeHtml(title)}</h1>
<p class="summary">${escapeHtml(summary)}</p>
<p class="meta">نویسنده: <a href="https://github.com/${escapeHtml(author)}" rel="noopener">@${escapeHtml(author)}</a> · تأییدشده توسط مالک سایت · <a href="https://github.com/${REPO}/issues/${issueNumber}" rel="noopener">Issue #${issueNumber}</a></p>
<article class="prose">
${renderMarkdown(content)}
</article>
<p class="note">این صفحه یک مشارکت مردمی است که مالک سایت آن را تأیید کرده است. متن با Markdown نوشته شده و HTML در آن اجرا نمی‌شود؛ ویرایش‌های بعدی را با تأیید مالک انجام دهید.</p>
<div class="pagefoot"><a href="../../">همهٔ مشارکت‌های مردمی</a><a href="https://github.com/${REPO}/issues/${issueNumber}" rel="noopener">این پیشنهاد در GitHub</a><a href="../../../">صفحهٔ اصلی</a></div>
</main>
</div></body>
</html>
`;
  writeFileSync(dir + "/index.html", page);
  pagePath = dir + "/index.html";
  liveUrl = canonical;
  item = {
    slug,
    kind,
    kind_label: label,
    title,
    summary,
    author,
    url: "pages/" + slug + "/",
    repo_url: "https://github.com/" + REPO + "/blob/master/" + pagePath,
    issue: Number(issueNumber),
    applied_at: new Date().toISOString(),
  };
}

/* ------------------------------------------------------------ catalog */

const catalogPath = "contribute/published.json";
let catalog = { updated: "", items: [] };
if (existsSync(catalogPath)) {
  try {
    const parsed = JSON.parse(readFileSync(catalogPath, "utf8"));
    if (parsed && Array.isArray(parsed.items)) catalog = parsed;
  } catch (error) {
    catalog = { updated: "", items: [] };
  }
}
/**
 * A published page must also be discoverable, so it is added to the site's
 * sitemap once. Edits are Markdown files, not pages, so they stay out.
 */
function addToSitemap(url) {
  const path = "sitemap.xml";
  if (!existsSync(path)) return;
  let xml = readFileSync(path, "utf8");
  if (xml.includes("<loc>" + url + "</loc>")) return;
  const entry = [
    "  <url>",
    "    <loc>" + url + "</loc>",
    "    <lastmod>" + new Date().toISOString().slice(0, 10) + "</lastmod>",
    "    <changefreq>monthly</changefreq>",
    "    <priority>0.6</priority>",
    "  </url>",
    "",
  ].join("\n");
  xml = xml.replace("</urlset>", entry + "</urlset>");
  writeFileSync(path, xml);
  console.log("Added to sitemap: " + url);
}

if (kind !== "edit") addToSitemap(canonical);

const items = catalog.items.filter((entry) => !(entry.slug === slug && entry.kind === kind));
items.unshift(item);
const next = {
  updated: new Date().toISOString().slice(0, 10),
  items,
};
writeFileSync(catalogPath, JSON.stringify(next, null, 2) + "\n");

const message =
  kind === "edit"
    ? `✅ پیشنهاد ویرایش «${title}» از @${author} تأیید شد و به‌صورت یک سند پیشنهادی ثبت شد.`
    : `✅ پیشنهاد «${title}» از @${author} تأیید و منتشر شد.`;

writeFileSync(
  "/tmp/apply.json",
  JSON.stringify({ url: liveUrl, message, issue: issueNumber }) + "\n"
);

console.log("Applied " + pagePath);
console.log("Live: " + liveUrl);
