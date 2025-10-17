import express from "express";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const app = express();
const PORT = process.env.PORT || 3131;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_DIR = path.join(__dirname, "captures");

app.use(express.json({ limit: "5mb" }));

// CORS for dev-console POSTs
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

const safe = (s = "") =>
  s
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 140);
const tsForName = (d = new Date()) =>
  d
    .toISOString()
    .replace("T", "__")
    .replace(/\..+Z$/, "__UTC")
    .replace(/:/g, "."); // e.g., 2025-10-17__01.05.22__UTC

const htmlEscape = (s = "") =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

app.post("/capture", async (req, res) => {
  try {
    const {
      source = {},
      selector = "",
      mode = "text",
      items = [],
    } = req.body || {};
    const {
      url = "",
      title = "",
      host = "",
      ts = new Date().toISOString(),
    } = source;

    await fs.mkdir(OUT_DIR, { recursive: true });

    const fname = `${tsForName(new Date(ts))} - ${safe(
      host || "unknown-host"
    )} - ${safe(title || "Untitled")}.html`;
    const fpath = path.join(OUT_DIR, fname);

    const listItems = items
      .map((it, i) => {
        const href = it.href
          ? `<a href="${htmlEscape(it.href)}">${htmlEscape(it.href)}</a>`
          : "";
        const val = it.value != null ? String(it.value) : "";
        return (
          `<li><div><strong>#${i + 1}</strong> — <code>${htmlEscape(
            val
          )}</code></div>` +
          (href ? `<div>${href}</div>` : "") +
          `<details><summary>DOM</summary><pre>${htmlEscape(
            it.html || ""
          )}</pre></details></li>`
        );
      })
      .join("\n");

    const rawTextLines = items
      .map((it) => {
        const textContent = it.text != null ? String(it.text) : "";
        return htmlEscape(textContent);
      })
      .filter((line) => line.trim().length > 0)
      .join("\n");

    const capturedElements = items
      .map((it) => it.html || "")
      .filter((html) => html.trim().length > 0)
      .join("\n");

    const pretty = (obj) => htmlEscape(JSON.stringify(obj, null, 2));

    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Capture • ${htmlEscape(title)}</title>
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>
body {
  font: 14px/1.4 system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif;
  padding: 24px;
  background-color: #1a1a1a;
  color: #e0e0e0;
}
header { margin-bottom: 20px; }
code, pre {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  background-color: #2d2d2d;
  padding: 2px 4px;
  border-radius: 3px;
}
pre {
  background-color: #2d2d2d;
  padding: 12px;
  border-radius: 6px;
  overflow-x: auto;
}
ol { padding-left: 1.5em; }
li { margin-bottom: 10px; }
details { margin-top: 6px; }
.meta { color: #b0b0b0; }
h1, h2 { color: #ffffff; }
a { color: #4da6ff; }
a:visited { color: #b366ff; }
summary { cursor: pointer; color: #4da6ff; }
</style>
</head>
<body>
<header>
<h1>DOM Capture</h1>
<p class="meta">
Saved: <strong>${tsForName(new Date(ts))}</strong><br/>
From: <strong>${htmlEscape(title || "")}</strong><br/>
URL: <a href="${htmlEscape(url)}">${htmlEscape(url)}</a><br/>
Host: ${htmlEscape(host || "")}<br/>
Selector: <code>${htmlEscape(selector)}</code> • Mode: <code>${htmlEscape(
      mode
    )}</code>
</p>
</header>


<h2>Raw Text</h2>
<pre>${rawTextLines}</pre>


<h2>Captured Elements</h2>
<div style="border: 1px solid #444; padding: 10px; margin: 10px 0; background: #2a2a2a; border-radius: 6px;">
${capturedElements}
</div>


<h2>Items (${items.length})</h2>
<ol>
${listItems}
</ol>


<h2>Raw payload</h2>
<pre>${pretty({ source, selector, mode, items })}</pre>
</body>
</html>`;

    await fs.writeFile(fpath, html, "utf8");
    console.log(`📝 Web capture saved to ${fname}`);
    res.json({ ok: true, path: fpath, file: fname, dir: OUT_DIR });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: String(err?.message || err) });
  }
});

app.listen(PORT, () => {
  console.log(`⚡ DOM capture server listening on http://localhost:${PORT}`);
});
