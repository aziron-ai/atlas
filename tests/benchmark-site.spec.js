const fs = require("node:fs");
const path = require("node:path");
const { test, expect } = require("@playwright/test");

const baseURL = process.env.ATLAS_BENCHMARK_URL || "http://127.0.0.1:4179/";
const release = require("../package.json").version;
const site = JSON.parse(
  fs.readFileSync(path.join(__dirname, "..", "data", "site-data.json"), "utf8")
);

// Every published data artifact must be free of local machine paths and
// personal identifiers — the same invariant scripts/sanitize-public-data.mjs
// enforces at build time, re-checked here against the committed files.
const BANNED = [/\/Users\//, /damirdarasu/, /\/tmp\/atlas-live/, /MsysTechnologies/i];

// Install commands that must appear VERBATIM under #install.
const INSTALL_COMMANDS = [
  "brew install --cask aziron-ai/atlas/atlas",
  "npm install -g @aziron/atlas",
  "python -m pip install aziron-atlas",
  "atlas index .",
  "atlas mcp --transport stdio",
];

const SECTIONS = [
  "hero", "summary", "knob", "languages", "versus",
  "field", "real", "agents", "agent-languages", "lsp-truth", "relevance",
  "graph", "evidence", "install",
];

const DOC_PAGES = [
  "tour",
  "getting-started",
  "installation",
  "concepts",
  "dashboard",
  "code-map",
  "search-and-ask",
  "workbench",
  "impact",
  "history",
  "sources",
  "observe",
  "skills",
  "assistants",
  "mcp",
  "cli",
  "indexing",
  "service",
  "configuration",
  "teams",
  "upgrade",
  "troubleshooting",
  "privacy",
  "languages",
  "benchmarks",
];

test.describe("atlas product and documentation", () => {
  test("overview makes the product, local model, and evidence paths clear", async ({ page }) => {
    await page.goto(`${baseURL}#overview`, { waitUntil: "networkidle" });
    const hero = page.getByTestId("product-hero");
    await expect(hero.getByRole("heading", { level: 1 })).toContainText("Atlas is the map");
    await expect(hero).toContainText("Atlas surveys your repository into a local graph");
    await expect(hero).toContainText("One local binary");
    await expect(page.getByTestId("product-install")).toContainText(
      "brew install --cask aziron-ai/atlas/atlas"
    );
    await expect(page.getByTestId("product-nav")).toContainText(`v${site.version}`);
    await expect(page.getByRole("link", { name: /View benchmark evidence/ })).toHaveAttribute("href", "#benchmarks");
    await expect(page.locator('link[rel="icon"][type="image/svg+xml"]')).toHaveAttribute("href", "assets/atlas-mark.svg");
    await expect(page.locator("img.brand-mark")).toHaveCount(2);
    await expect(page.locator("img.brand-mark").first()).toHaveAttribute("src", "assets/atlas-mark.svg");
    const productHuntBadge = page.getByTestId("producthunt-badge");
    await expect(productHuntBadge).toBeVisible();
    await expect(productHuntBadge).toHaveAttribute("href", /producthunt\.com\/products\/atlas-44/);
    await expect(productHuntBadge.locator("img")).toHaveAttribute("width", "250");
  });

  test("pip install matches the Python guide", async ({ page }) => {
    await page.goto(`${baseURL}#overview`);
    const install = page.getByTestId("product-install");
    await install.getByRole("tab", { name: "pip", exact: true }).click();
    await expect(install.locator("code")).toHaveText("python -m pip install aziron-atlas");
    await page.goto(`${baseURL}#docs/installation`);
    const article = page.getByTestId("docs-article");
    await expect(article).toContainText("python -m pip install aziron-atlas");
    await expect(article).toContainText("python -m aziron_atlas --version");
    await expect(article.locator('a[href="https://pypi.org/project/aziron-atlas/"]')).toBeVisible();
  });

  test("all consumer documentation pages render with task content", async ({ page }) => {
    for (const slug of DOC_PAGES) {
      await page.goto(`${baseURL}#docs/${slug}`, { waitUntil: "networkidle" });
      const article = page.getByTestId("docs-article");
      await expect(article, slug).toBeVisible();
      await expect(article.locator("h1"), slug).not.toBeEmpty();
      await expect(article.locator("h2").first(), slug).toBeVisible();
    }
  });

  test("upgrade and recovery are consistent across both documentation views", async ({ page }) => {
    let reference;
    for (const target of ["docs/upgrade/", "#docs/upgrade"]) {
      await page.goto(baseURL + target);
      const guide = page.locator("[data-guide]");
      await expect(guide.locator("h1")).toHaveText("Upgrade and recovery");
      await expect(guide.locator(".ug-version")).toHaveText(`Atlas v${release}`);
      await expect(guide.locator(".ug-note")).toContainText("Keep your existing index");
      await expect(guide.locator(".ug-release").first()).toContainText(`v${release}`);
      await expect(guide.locator("#index")).toContainText("atlas index . --reindex");
      await expect(guide.locator("#recover")).toContainText("Never merge old and new index files");
      const guideText = (await guide.textContent()).replace(/\s+/g, " ");
      if (reference) expect(guideText).toEqual(reference);
      reference = guideText;
      for (const method of ["npm", "Python (pip or pipx)", "Homebrew", "Archive", "Atlas updater"]) {
        const choice = guide.getByRole("button", {name: method, exact: true});
        await choice.click();
        await expect(choice).toHaveAttribute("aria-pressed", "true");
        await expect(guide.locator(".ug-method:visible")).toHaveCount(1);
        await expect(guide.locator(".ug-method:visible h4")).toHaveText(method);
      }
      const stale = guide.locator("details").filter({hasText:"A definition is stale"});
      await stale.locator("summary").click();
      await expect(stale.locator("pre")).toBeVisible();
      await guide.getByRole("link", {name:"Recovery", exact:true}).click();
      await expect(guide.locator("#recover-title")).toBeInViewport();
      for (const width of [390, 1280]) {
        await page.setViewportSize({ width, height: 840 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      }
    }
  });

  test("the static upgrade guide keeps every channel accessible without JavaScript", async ({ browser }) => {
    const page = await browser.newPage({javaScriptEnabled: false});
    try {
      await page.goto(baseURL + "docs/upgrade/#recover");
      const recovery = page.locator("#recover");
      await expect(recovery).toContainText(/npm install -g @aziron\/atlas@\d+\.\d+\.\d+/);
      expect(fs.readFileSync(path.join(__dirname, "..", "docs", "upgrade", "index.html"), "utf8")).toMatch(/<!--email_off-->@aziron\/atlas@\d+\.\d+\.\d+<!--\/email_off-->/);
      await expect(page.locator("#recover-title")).toBeInViewport();
      await expect(page.locator(".ug-method:visible")).toHaveCount(5);
      await expect(page.locator(".ug-method").filter({ hasText: "Python (pip or pipx)" })).toContainText("python -m pip install --upgrade aziron-atlas");
      await expect(page.locator("[data-copy]:visible")).toHaveCount(0);
      await page.locator("summary").first().click();
      await expect(page.locator("details[open]")).toHaveCount(1);
    } finally {
      await page.close();
    }
  });

  test("installation and assistant setup use current public coordinates", async ({ page }) => {
    await page.goto(`${baseURL}#docs/tour`, { waitUntil: "networkidle" });
    await page.getByTestId("docs-article").getByRole("link", { name: "Installation guide" }).click();
    await expect(page).toHaveURL(/#docs\/installation$/);

    await page.goto(`${baseURL}#docs/installation`, { waitUntil: "networkidle" });
    await expect(page.getByTestId("docs-article")).toContainText("aziron-ai/atlas/atlas");
    await expect(page.getByTestId("docs-article")).toContainText("@aziron/atlas");
    await expect(page.getByTestId("docs-article")).toContainText("@aziron-ai/atlas");
    const article = page.getByTestId("docs-article");
    for (const example of [
      `@aziron/atlas@${release}`, `VERSION=${release}`, "brew install --cask atlas", "atlas update apply",
    ]) {
      await expect(article).toContainText(example);
    }
    await expect(page.getByTestId("product-nav")).toContainText(`v${release}`);

    await page.goto(`${baseURL}#docs/assistants`, { waitUntil: "networkidle" });
    await expect(page.getByTestId("docs-article")).toContainText("atlas bootstrap --dry-run");
    await expect(page.getByTestId("docs-article")).toContainText("codex,claude,claude-desktop");
  });

  test("static installation docs also show the released version without JavaScript", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    try {
      const page = await context.newPage();
      const response = await page.goto(new URL("docs/installation/", baseURL).toString());
      expect(response.status()).toBe(200);
      for (const example of [
        `@aziron/atlas@${release}`, `VERSION=${release}`, "brew install --cask atlas", "atlas update apply",
      ]) {
        await expect(page.locator("article")).toContainText(example);
      }
      await expect(page.locator("footer.site")).toContainText(`Atlas v${release}`);
    } finally {
      await context.close();
    }
  });

  test("primary navigation reaches docs, benchmarks, and downloadable data", async ({ page, request }) => {
    await page.goto(`${baseURL}#overview`, { waitUntil: "networkidle" });
    await page.getByTestId("product-nav").getByRole("link", { name: "Documentation", exact: true }).click();
    await expect(page).toHaveURL(/#docs\/getting-started$/);
    await expect(page.getByTestId("docs-article")).toBeVisible();

    const response = await request.get(new URL("data/site-data.json", baseURL).toString());
    expect(response.status()).toBe(200);
    expect((await response.json()).version).toBe(release);
  });
});

test.describe("atlas benchmark evidence", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(`${baseURL}#benchmarks`, { waitUntil: "networkidle" });
    await page.waitForSelector("#hero");
  });

  test("renders every section of the story", async ({ page }) => {
    for (const id of SECTIONS) {
      await expect(page.locator(`#${id}`), id).toHaveCount(1);
    }
  });

  test("uses the native evidence label in user-facing benchmark copy", async ({ page }) => {
    await expect(page.getByText("native", { exact: true }).first()).toBeVisible();
    await expect(page.locator("body")).not.toContainText(/fixture[- ]truth/i);
  });

  test("agent-harness section: one panel per agent, honest caveat, runnable suite", async ({ page }) => {
    for (const a of site.agentBench.agents) {
      const panel = page.getByTestId(`agent-panel-${a.id}`);
      await expect(panel).toBeVisible();
      // every benchmarked mode appears with its mean total tokens
      for (const cell of site.agentBench.cells.filter((c) => c.agent === a.id)) {
        await expect(panel).toContainText(
          new Intl.NumberFormat("en-US").format(cell.totalTokens)
        );
      }
    }
    const run = page.getByTestId("agent-run-yourself");
    await expect(run).toContainText("agent-bench/agent_token_bench.py");
    await expect(page.getByTestId("agents")).toContainText("not comparable");
    // the run it replaces is named, dated and linked — never silently swapped
    if (site.agentBench.supersedes) {
      const sup = page.getByTestId("agent-supersedes");
      await expect(sup).toContainText(site.agentBench.supersedes.date);
      await expect(sup.locator("a[download]")).toHaveAttribute("href", site.agentBench.supersedes.artifact);
      // what moved between the two runs is stated, from the data
      await expect(page.getByTestId("agent-moved")).toHaveText(site.agentBench.supersedes.moved);
    }
  });

  test("agent-harness run history: the current run and the two it superseded, with marginal ratios", async ({ page }) => {
    const ab = site.agentBench;
    const x = (v) => `${Number(v).toFixed(2)}×`;
    const nf = new Intl.NumberFormat("en-US");
    expect(ab.history).toHaveLength(3);
    expect(ab.history[0].current).toBe(true);
    expect(ab.history[1].artifact).toBe(ab.supersedes.artifact);

    const rows = page.getByTestId("agent-history-row");
    await expect(rows).toHaveCount(3);
    for (const [i, h] of ab.history.entries()) {
      await expect(rows.nth(i)).toContainText(h.date);
      await expect(rows.nth(i).locator("a[download]")).toHaveAttribute("href", h.artifact);
      for (const a of h.agents) {
        await expect(rows.nth(i)).toContainText(a.harness);
        await expect(rows.nth(i)).toContainText(nf.format(a.calibrationTotal));
        await expect(rows.nth(i)).toContainText(a.atlasF1.toFixed(3));
        await expect(rows.nth(i)).toContainText(`${x(a.vsAtlasTotalTokens.baseline)} / ${x(a.vsAtlasTotalTokens.graphify)}`);
        await expect(rows.nth(i)).toContainText(`${x(a.vsAtlasMarginal.baseline)} / ${x(a.vsAtlasMarginal.graphify)}`);
      }
    }

    // the marginal-cost view sits beside the total ratios, with what the floor is
    const marginal = page.getByTestId("agent-marginal");
    await expect(marginal).toBeVisible();
    await expect(marginal).toContainText("Reply with exactly: OK");
    await expect(page.getByTestId("agent-marginal-row")).toHaveCount(ab.agents.length);
    for (const a of ab.agents) {
      // marginal = mean total − floor, recomputed here from the cells and the floor
      const atlasCell = ab.cells.find((c) => c.agent === a.id && c.mode === "atlas");
      expect(Math.abs(a.marginalTokens.atlas - (atlasCell.totalTokens - a.calibrationTotal))).toBeLessThanOrEqual(1);
      await expect(marginal).toContainText(nf.format(a.marginalTokens.atlas));
      await expect(marginal).toContainText(`${x(a.vsAtlas.baseline.marginal)} / ${x(a.vsAtlas.graphify.marginal)}`);
      await expect(page.getByTestId(`agent-marginal-chips-${a.id}`)).toContainText(x(a.vsAtlas.graphify.marginal));
    }
  });

  test("eight-language agent section: one row per language and the verdict", async ({ page }) => {
    const L = site.agentBenchLanguages;
    test.skip(!L, "no multi-language run in this payload");
    const rows = page.getByTestId("agent-languages-row");
    await expect(rows).toHaveCount(L.languages.length);
    await expect(page.getByTestId("agent-languages-verdict")).toContainText(`${L.verdict.pass}/${L.verdict.total}`);
    for (const [i, l] of L.languages.entries()) {
      await expect(rows.nth(i)).toContainText(l.repo);
      for (const a of ["claude", "codex"]) {
        const atlas = l.cells.find((c) => c.agent === a && c.mode === "atlas");
        await expect(rows.nth(i)).toContainText(atlas.f1.toFixed(3));
      }
    }
  });

  test("tool-level LSP-truth section: one row per language", async ({ page }) => {
    const T = site.lspTruthLanguages;
    test.skip(!T, "no LSP-truth run in this payload");
    const rows = page.getByTestId("lsp-truth-row");
    await expect(rows).toHaveCount(T.languages.length);
    for (const [i, l] of T.languages.entries()) {
      await expect(rows.nth(i)).toContainText(l.meanF1.toFixed(3));
    }
    await expect(page.getByTestId("lsp-truth")).toContainText(T.atlasBuild);
  });

  test("relevance section: pooled and adversarial tables, gate, findings, runnable harness", async ({ page }) => {
    const R = site.relevance;
    test.skip(!R, "no relevance run in this payload");
    const pooledRows = Object.values(R.pooled).reduce((n, rows) => n + rows.length, 0);
    await expect(page.getByTestId("relevance-pooled-row")).toHaveCount(pooledRows);
    for (const a of R.adversarial) {
      await expect(page.getByTestId("relevance-adversarial")).toContainText(a.safe.toFixed(3));
    }
    await expect(page.getByTestId("relevance-gate")).toContainText(`${R.gate.thresholds - R.gate.failures}/${R.gate.thresholds}`);
    await expect(page.getByTestId("relevance-findings").locator("li")).toHaveCount(R.findings.length);
    await expect(page.getByTestId("relevance-run-yourself")).toContainText("relevance-bench/relevance_bench.py");
  });

  test("benchmark page renders no NaN or undefined", async ({ page }) => {
    const text = await page.locator("main").evaluate((el) => el.textContent);
    expect(text).not.toMatch(/\bNaN\b|\bundefined\b/);
  });

  test("hero carries report headlines and fresh-run corroboration chips", async ({ page }) => {
    const hero = page.getByTestId("hero");
    // the headline pair: pooled token advantage and the caller F1 it beats
    await expect(hero).toContainText(`${site.report.headline.tokensPooled}×`);
    await expect(hero).toContainText(site.report.headline.atlasF1.toFixed(3));
    await expect(hero).toContainText(site.report.headline.graphifyF1.toFixed(3));
    const chips = page.getByTestId("fresh-chips");
    await expect(chips).toContainText(
      `${site.fresh.saturation.perfect}/${site.fresh.saturation.total}`
    );
    await expect(chips).toContainText(site.fresh.lspTruth.meanF1.toFixed(3));
    await expect(page.getByTestId("frontier").locator("svg")).toHaveCount(1);
  });

  test("maturity ladder offers both the viz and the table view", async ({ page }) => {
    await expect(page.getByTestId("maturity-ladder")).toBeVisible();
    // every one of the 40 code languages appears as a chip in the ladder
    await expect(page.getByTestId("maturity-lang")).toHaveCount(
      site.report.maturity.levels.reduce((s, l) => s + l.langs.length, 0)
    );
    // fixture-perfect languages are badged AT THEIR REAL LEVEL — a fixture
    // pass is a floor, not a promotion, and must not move a language up a rung
    const fixtureOnly = page.getByTestId("maturity-lang").filter({ hasText: "FIXTURE" });
    await expect(fixtureOnly).toHaveCount(site.report.maturity.fixtureOnly.langs.length);
    // dart must NOT appear at L5: the retraction has to survive a rebuild
    expect(site.report.maturity.levels.find((l) => l.id === "L5").langs).not.toContain("dart");
    expect(site.report.maturity.levels.find((l) => l.id === "L4").langs).toContain("dart");

    await page.getByTestId("maturity-view-table").click();
    await expect(page.getByTestId("maturity-table")).toBeVisible();
    await expect(
      page.getByTestId("maturity-table").locator("tbody tr")
    ).toHaveCount(site.report.maturity.totalCodeLanguages);
    await expect(page.getByTestId("maturity-table")).toContainText("fixture-perfect only");
  });

  test("win map covers all 37 benchmark languages", async ({ page }) => {
    await expect(page.getByTestId("winmap").locator("> div")).toHaveCount(
      site.report.perLanguage.length
    );
  });

  test("install commands are present verbatim", async ({ page }) => {
    // textContent, not innerText: inactive install tabs stay in the DOM
    // (hidden) so the verbatim commands are always auditable
    const text = await page.locator("#install").evaluate((el) => el.textContent);
    for (const cmd of INSTALL_COMMANDS) {
      expect(text, cmd).toContain(cmd);
    }
    // download URL tracks the released version (package.json → site-data.json)
    expect(text).toContain(`atlas_${site.version}_linux_amd64.tar.gz`);
  });

  test("nav chip shows the released version", async ({ page }) => {
    await expect(page.getByTestId("product-nav")).toContainText(`v${site.version}`);
  });

  test("evidence drawer links resolve", async ({ page, request }) => {
    const links = page.getByTestId("artifact-drawer").locator("a[download]");
    const hrefs = await links.evaluateAll((as) => as.map((a) => a.getAttribute("href")));
    expect(hrefs.length).toBeGreaterThanOrEqual(site.artifacts.length);
    for (const href of hrefs) {
      const res = await request.get(new URL(href, baseURL).toString());
      expect(res.status(), href).toBe(200);
    }
  });

  test("published payloads carry no local paths or personal identifiers", async () => {
    const dataDir = path.join(__dirname, "..", "data");
    const files = [];
    for (const dir of [dataDir, path.join(dataDir, "raw")]) {
      for (const f of fs.readdirSync(dir)) {
        const p = path.join(dir, f);
        if (fs.statSync(p).isFile() && /\.(json|md)$/.test(f)) files.push(p);
      }
    }
    for (const p of files) {
      const text = fs.readFileSync(p, "utf8");
      for (const re of BANNED) {
        expect(re.test(text), `${path.basename(p)} matches ${re}`).toBe(false);
      }
    }
  });

  test("crawler-facing layer: static digest, structured data, robots, sitemap, llms.txt", async ({ page }) => {
    // What a no-JS crawler (GPTBot, ClaudeBot, first-pass Googlebot) receives.
    const raw = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
    expect(raw).toContain('rel="canonical"');
    expect(raw).toContain("application/ld+json");
    expect(raw).toContain('property="og:image"');
    expect(raw).toContain("Language maturity ladder");
    expect(raw).toContain(`Download v${site.version}`);
    expect(raw).toContain(String(site.report.headline.tokensPooled));
    // the retraction must reach a no-JS crawler, not just the interactive page
    expect(raw).toContain("Requalified");
    expect(raw).toContain("Retracted claims");
    // every retired claim reaches the crawler with its replacement attached
    for (const row of site.report.scorecard.retired) expect(raw).toContain(row.replacedBy);
    for (const f of ["robots.txt", "sitemap.xml", "llms.txt"]) {
      expect(fs.existsSync(path.join(__dirname, "..", f)), f).toBe(true);
    }
    // and the digest actually renders without JavaScript
    const ctx = await page.context().browser().newContext({ javaScriptEnabled: false });
    const nojs = await ctx.newPage();
    await nojs.goto(baseURL, { waitUntil: "domcontentloaded" });
    await expect(nojs.locator("h1")).toContainText("Atlas");
    await expect(nojs.locator("body")).toContainText("Product documentation");
    await expect(nojs.locator("table").first()).toBeVisible();
    await ctx.close();
  });

  test("L5 promotion panel matches the run artifact", async ({ page }) => {
    test.skip(!site.l5run, "no promotion run artifact in this payload");
    await expect(page.getByTestId("l5-promotion")).toBeVisible();
    await expect(
      page.getByTestId("l5-promotion-table").locator("tbody tr")
    ).toHaveCount(site.l5run.rows.length);
    // every promoted language renders a NEW badge chip at L5
    const promoted = site.report.maturity.promoted?.langs || [];
    const newChips = page.getByTestId("maturity-lang").filter({ hasText: "NEW" });
    await expect(newChips).toHaveCount(promoted.length);
  });

  test("no console errors on load", async ({ page }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => {
      if (m.type() === "error" && !/favicon/.test(m.text())) errors.push(m.text());
    });
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForTimeout(600);
    expect(errors).toEqual([]);
  });
});
