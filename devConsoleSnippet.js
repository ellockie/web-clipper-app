(() => {
  const selector = prompt(
    "CSS selector (e.g. a[aria-label], .js-issue .ghx-summary)",
    ".ghx-issue .ghx-summary"
  );
  if (!selector) return;
  const mode = prompt(
    'What to extract? "text" | "html" | "@attrName" (e.g. @href, @title)',
    "text"
  );

  const nodes = Array.from(document.querySelectorAll(selector));
  const items = nodes.map((el) => {
    const text = (el.textContent || "").trim();
    const html = el.outerHTML || "";
    const href = el.href || el.getAttribute?.("href") || null;
    let value = text;
    if (mode === "html") value = html;
    else if (mode && mode.startsWith("@"))
      value = el.getAttribute(mode.slice(1));

    return {
      value,
      text,
      html,
      tag: el.tagName,
      href,
    };
  });

  const payload = {
    selector,
    mode,
    items,
    source: {
      url: location.href,
      title: document.title,
      host: location.host,
      ts: new Date().toISOString(),
    },
  };

  fetch("http://localhost:3131/capture", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  })
    .then((r) => r.json())
    .then((j) => console.log("Saved →", j))
    .catch((err) => console.error("Capture failed:", err));
})();
