// Shared by the static guide and the interactive docs. Only checked-in Markdown
// is rendered. The full guide and its disclosure controls work without JS.
const topics = [
  ["upgrade", "Upgrade", "M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5"],
  ["index", "Your index", "M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0"],
  ["triage", "Troubleshooting", "M2 12h5l3-8 4 16 3-8h5"],
  ["recover", "Recovery", "M3 4v6h6M3 10a9 9 0 1 1 2 8"],
  ["releases", "Release history", "M4 4v5h5M4 9a9 9 0 1 1 0 7M12 7v5l3 2"],
  ["uninstall", "Uninstall", "M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14m-8 4v6m4-6v6"],
];
const icon = d => `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
const esc = s => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const inline = s => esc(s)
  .replace(/\x60([^\x60]+)\x60/g, "<code>$1</code>")
  .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
  .replace(/\[([^\]]+)\]\((https:\/\/[^\s"()<>]+)\)/g, '<a href="$2">$1</a>');

function blocks(text) {
  return text.trim().split(/\n\n+/).map(part => {
    if (!part.startsWith("\x60\x60\x60")) return `<p>${inline(part)}</p>`;
    const command = part.split("\n").slice(1, -1).join("\n");
    return `<div class="ug-code"><pre><code>${esc(command)}</code></pre>
      <button type="button" data-copy aria-label="Copy commands" hidden>${icon("M9 9h12v12H9zM15 6V3H3v12h3")}<span aria-live="polite">Copy</span></button></div>`;
  }).join("");
}

function choices(text, level) {
  const parts = text.split("\n" + "#".repeat(level) + " ");
  return [parts.shift().trim(), parts.map(part => {
    const i = part.indexOf("\n");
    return [part.slice(0, i).trim(), part.slice(i).trim()];
  })];
}

function methods(text) {
  const [intro, items] = choices(text, 4);
  if (!items.length) return blocks(intro);
  return blocks(intro) + `<div class="ug-methods">
    <div role="group" aria-label="Installation method" class="ug-selector" hidden>${items.map(([title], i) =>
      `<button type="button" aria-controls="method-${i}" data-channel="${i}">${esc(title)}</button>`).join("")}</div>
    ${items.map(([title,body], i) =>
      `<div class="ug-method" id="method-${i}"><h4>${esc(title)}</h4>${blocks(body)}</div>`).join("")}
  </div>`;
}

function section(text, i, version) {
  const [title, body] = [text.split("\n")[0], text.slice(text.indexOf("\n"))];
  const [intro, items] = choices(body, 3);
  const [id, , path] = topics[i];
  const entries = items.map(([h, content], j) => {
    if (id === "triage") {
      return `<details><summary>${esc(h)}${icon("M5 12h14m-7-7v14")}</summary><div>${blocks(content)}</div></details>`;
    }
    if (id === "releases") {
      return `<div class="ug-release"><h3>v${esc(h)}${h === version ? "<small>Current</small>" : ""}</h3>${blocks(content)}</div>`;
    }
    if (id === "index") {
      return `<div class="ug-rule"><h3>${esc(h)}</h3>${blocks(content)}</div>`;
    }
    return `<div class="ug-step"><span class="ug-count" aria-hidden="true">${j+1}</span><h3>${esc(h)}</h3>${methods(content)}</div>`;
  }).join("");
  return `<section class="ug-section" id="${id}" aria-labelledby="${id}-title">
    <h2 id="${id}-title">${icon(path)}${esc(title)}</h2>${intro ? blocks(intro) : ""}${entries}</section>`;
}

// A contour survey and a short route echo the Atlas map in the main site.
function terrain() {
  const lines = Array.from({length: 28}, (_, i) =>
    `<path d="M-30 ${50+i*9} C84 ${20+i*9} 88 ${152+i*6} 193 ${122+i*5} S305 ${-76+i*8} 501 ${0+i*9}"/>`).join("");
  return `<svg class="ug-map" aria-hidden="true" viewBox="0 0 460 220" fill="none" preserveAspectRatio="xMidYMid slice">
    <g stroke="currentColor" stroke-opacity=".27">${lines}</g>
    <path d="M90 161C222 187 198 64 287 95S386 14 424 39" stroke="currentColor" stroke-width="2.4" stroke-dasharray="5 6"/>
    <g fill="white" stroke="currentColor" stroke-width="3"><circle cx="90" cy="161" r="6"/><circle cx="287" cy="95" r="6"/><circle cx="424" cy="39" r="6"/></g></svg>`;
}

export function renderUpgrade(markdown, version) {
  const [hero, sections] = choices(markdown, 2);
  const [title, deck, note] = hero.split(/\n\n+/);
  if (sections.length !== topics.length || !sections[4][1].startsWith("### "+version+"\n")) {
    throw new Error("Check the upgrade guide sections and current release before publishing");
  }
  return `<div class="ug" data-guide>
    <header class="ug-hero">${terrain()}<div>
      <a class="ug-version" href="https://github.com/aziron-ai/atlas/releases/tag/v${version}">Atlas v${version} ${icon("M6 18 18 6M7 6h11v11")}</a>
      <h1>${esc(title.replace(/^# /,""))}</h1><p>${inline(deck)}</p></div>
    </header>
    <div class="ug-layout">
      <nav class="ug-menu" aria-label="Upgrade guide"><div class="ug-nav">
        <span>On this page</span>
        ${topics.map(([id,label,path],i) => `<a href="#${id}"${i===0?' aria-current="location"':""}>${icon(path)}${label}</a>`).join("")}
      </div></nav>
      <div class="ug-content">
        <aside class="ug-note">${icon("M12 2 4 5v6q0 7 8 11 8-4 8-11V5zM8.5 11.5l2.5 2.5 4.5-5")}<div>${inline(note)}</div></aside>
        ${sections.map(([h,body],i)=>section(h+"\n\n"+body,i,version)).join("")}
      </div>
    </div></div>`;
}

// Self-contained for the inline script on the static, no-framework page.
export function activateUpgrade(root, interactive = false) {
  const links = [...root.querySelectorAll(".ug-menu a")];
  const sections = [...root.querySelectorAll(".ug-section")];
  const channels = [...root.querySelectorAll("[data-channel]")];
  function selectChannel(item) {
    channels.forEach(button => {
      button.setAttribute("aria-pressed", String(button === item));
      root.querySelector("#"+button.getAttribute("aria-controls")).hidden = button !== item;
    });
  }
  if (channels.length) {
    selectChannel(channels[0]);
    root.querySelector(".ug-selector").hidden = false;
    root.classList.add("ug-ready");
  }
  for (const button of root.querySelectorAll("[data-copy]")) button.hidden = false;
  async function click(e) {
    const link = e.target.closest(".ug-menu a");
    if (link && interactive) {
      e.preventDefault();
      root.querySelector(link.getAttribute("href")).scrollIntoView({block:"start"});
    }
    const channel = e.target.closest("[data-channel]");
    if (channel) selectChannel(channel);
    const button = e.target.closest("[data-copy]");
    if (!button) return;
    const code = button.parentElement.querySelector("code");
    const label = button.querySelector("span");
    try {
      await navigator.clipboard.writeText(code.textContent);
      label.textContent = "Copied";
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      label.textContent = "Selected";
    }
    setTimeout(() => {label.textContent="Copy";}, 2000);
  }
  function track() {
    const offset = parseFloat(getComputedStyle(sections[0]).scrollMarginTop) + 12;
    let active = 0;
    sections.forEach((s,i) => { if (s.getBoundingClientRect().top <= offset) active = i; });
    if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight-2) active = sections.length-1;
    links.forEach((a,i) => {
      if (i === active) a.setAttribute("aria-current","location");
      else a.removeAttribute("aria-current");
    });
  }
  function restoreAnchor(event) {
    if (event.persisted) return;
    const target = sections.find(section => "#" + section.id === location.hash);
    if (target) requestAnimationFrame(() => target.scrollIntoView({block:"start"}));
  }
  if (!interactive) window.addEventListener("pageshow", restoreAnchor, {once:true});
  root.addEventListener("click",click);
  window.addEventListener("scroll",track,{passive:true});
  track();
  return () => {
    window.removeEventListener("pageshow",restoreAnchor);
    root.removeEventListener("click",click);
    window.removeEventListener("scroll",track);
  };
}
