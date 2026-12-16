import React, { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { createRoot } from "react-dom/client";
import { ArrowRight, Check, Copy, Download, ExternalLink } from "lucide-react";
import GraphExplorer from "./GraphExplorer";
import AtlasConsole, { buildEngine } from "./AtlasConsole";
import { getGraphData } from "./graphData";
import {
  CommandPalette,
  CountUp,
  Documentation,
  ProductHeader,
  ProductHome,
  useReveal,
  useSiteRoute,
} from "./ProductDocs";

/* ============================================================
   Atlas — Benchmark & Field Comparison
   Top-to-bottom redesign. One payload (data/site-data.json), two
   labeled evidence tiers: the July-2026 report is the citation,
   the Linux re-run corroborates it. No chart CDN — inline SVG.
   ============================================================ */

const fmt = new Intl.NumberFormat("en-US");

function cn(...c) {
  return c.filter(Boolean).join(" ");
}
function num(v) {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return "—";
  return fmt.format(v);
}
function f1fmt(v) {
  if (v === null || v === undefined) return "—";
  return Number(v).toFixed(3);
}
function langLabel(v) {
  const m = {
    cpp: "C++", javascript: "JavaScript", typescript: "TypeScript", objc: "Objective-C",
    csharp: "C#", ejs: "EJS", ets: "ETS", sql: "SQL", php: "PHP", r: "R", c: "C",
    powershell: "PowerShell", p4: "P4", byond: "BYOND",
  };
  if (m[v]) return m[v];
  if (!v) return "unknown";
  return String(v).replace(/\b\w/g, (c) => c.toUpperCase());
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return undefined;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const fn = (e) => setReduced(e.matches);
    mq.addEventListener?.("change", fn);
    return () => mq.removeEventListener?.("change", fn);
  }, []);
  return reduced;
}

/* ======================= shared primitives ============================== */

function CopyButton({ text, label = "copy" }) {
  const [copied, setCopied] = useState(false);
  const tRef = useRef(0);
  const onCopy = useCallback(() => {
    const done = () => {
      setCopied(true);
      window.clearTimeout(tRef.current);
      tRef.current = window.setTimeout(() => setCopied(false), 1400);
    };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(done);
      } else done();
    } catch {
      done();
    }
  }, [text]);
  useEffect(() => () => window.clearTimeout(tRef.current), []);
  return (
    <button
      type="button"
      data-testid="copy-button"
      onClick={onCopy}
      aria-label={copied ? "Copied" : `Copy ${label}`}
      className="focusring mono inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold transition"
      style={{
        border: "1px solid var(--line-strong)",
        background: "var(--surface-raised)",
        color: copied ? "var(--primary)" : "var(--muted)",
      }}
    >
      {copied ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
      {copied ? "copied ✓" : "copy"}
    </button>
  );
}

function SectionHeader({ kicker, title, children, actions, id }) {
  return (
    <div className="mb-7 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="max-w-3xl">
        {kicker && <div className="kicker" style={{ color: "var(--primary)" }}>{kicker}</div>}
        <h2
          id={id}
          className="mt-3 text-balance font-semibold tracking-tight"
          style={{ fontSize: "clamp(22px,3vw,30px)", lineHeight: 1.1, letterSpacing: "-0.015em" }}
        >
          {title}
        </h2>
        {children && (
          <p className="mt-3" style={{ fontSize: 15, lineHeight: 1.6, color: "var(--muted)" }}>
            {children}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap gap-2 md:justify-end">{actions}</div>}
    </div>
  );
}

const EVIDENCE_COLORS = {
  "fixture-truth": "var(--primary)",
  "LLM-scored": "var(--primary)",
  "LSP-truth": "var(--secondary)",
  "perf-only": "var(--warning)",
  "agent-harness": "var(--g2)",
  carried: "var(--warning)",
};
const EVIDENCE_LABELS = {
  "fixture-truth": "native",
  "LLM-scored": "LLM-scored",
  carried: "carried — not re-measured",
};
function EvidenceTag({ kind, children }) {
  const color = EVIDENCE_COLORS[kind] || "var(--muted)";
  const label = children || EVIDENCE_LABELS[kind] || kind;
  return (
    <span className="chip" style={{ borderColor: color, color }} title={label}>
      {label}
    </span>
  );
}

/* A fresh-run corroboration chip — visually distinct (dashed) from the
   canonical report numbers so the two evidence tiers never blur. */
function FreshChip({ children, title }) {
  return (
    <span
      className="chip"
      title={title || "Linux corroboration run — deterministic re-run on independent hardware"}
      style={{ borderStyle: "dashed", borderColor: "var(--primary-dim)", color: "var(--primary)" }}
    >
      <span aria-hidden style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--primary)", display: "inline-block" }} />
      {children}
    </span>
  );
}

function StatBig({ value, label, sub, accent }) {
  return (
    <div className="min-w-0">
      <div className="num" style={{ fontSize: "clamp(26px,3vw,34px)", fontWeight: 600, color: accent || "var(--text)", lineHeight: 1 }}>
        {value}
      </div>
      <div className="kicker mt-2">{label}</div>
      {sub && <div className="mt-1" style={{ fontSize: 12, color: "var(--faint)" }}>{sub}</div>}
    </div>
  );
}

function TermBlock({ lines }) {
  const text = lines.join("\n");
  return (
    <div className="term">
      <div className="flex items-center justify-between px-3 py-2" style={{ borderBottom: "1px solid var(--line)", background: "var(--surface)" }}>
        <span className="mono" style={{ fontSize: 11, color: "var(--faint)" }}>zsh</span>
        <CopyButton text={text} label="command" />
      </div>
      <div className="term-body">
        {lines.map((l, i) => (
          <div key={i}>
            <span className="term-prompt">$ </span>
            {l}
          </div>
        ))}
      </div>
    </div>
  );
}

/* =========================== console bar ================================ */

const NAV_ITEMS = [
  ["Frontier", "hero"],
  ["Knob", "knob"],
  ["Languages", "languages"],
  ["Versus", "versus"],
  ["Field", "field"],
  ["Proof", "real"],
  ["Agents", "agents"],
  ["8 languages", "agent-languages"],
  ["LSP truth", "lsp-truth"],
  ["Relevance", "relevance"],
  ["Evidence", "evidence"],
];

// Secondary in-page navigation for the long benchmark report. The primary
// site nav (Overview / Documentation / Benchmarks / Data) is provided by the
// shared <ProductHeader>, which stays consistent across every view — this
// strip only jumps between sections of the benchmark page and sits beneath it.
function ConsoleBar({ active }) {
  return (
    <nav
      data-testid="benchmark-subnav"
      className="sticky z-30"
      style={{
        top: 64,
        background: "var(--header-bg)",
        backdropFilter: "blur(12px)",
        WebkitBackdropFilter: "blur(12px)",
        borderBottom: "1px solid var(--line)",
      }}
      aria-label="Benchmark sections"
    >
      <div className="shell flex h-11 items-center gap-1 overflow-x-auto">
        <span className="kicker hidden shrink-0 pr-2 sm:inline" style={{ color: "var(--faint)" }}>
          Sections
        </span>
        {NAV_ITEMS.map(([label, anchor]) => (
          <a
            key={anchor}
            className="navlink focusring shrink-0"
            href={`#${anchor}`}
            data-active={active === anchor}
          >
            {label}
          </a>
        ))}
      </div>
    </nav>
  );
}

/* ===================== hero — the efficiency frontier =================== */

function FrontierChart({ frontier }) {
  const W = 580, H = 396;
  // Derived from the plotted points, so the annotation can never disagree
  // with the chart it is annotating.
  const _hi = frontier.find((p) => p.id === "atlas-high");
  const _xhi = frontier.find((p) => p.id === "atlas-xhigh");
  const xFactor = _hi && _xhi ? Math.round((_xhi.tokens / _hi.tokens) * 10) / 10 : null;
  const L = 52, R = 570, T = 20, B = 350;
  const x = (tok) => L + (tok / 300) * (R - L);
  const y = (f1) => B - f1 * (B - T);
  const xTicks = [0, 50, 100, 150, 200, 250, 300];
  const yTicks = [0, 0.25, 0.5, 0.75, 1.0];
  const P = Object.fromEntries(frontier.map((p) => [p.id, { ...p, px: x(p.tokens), py: y(p.f1) }]));
  const color = (p) => (p.kind === "atlas" ? "var(--primary)" : p.kind === "rival" ? "var(--danger)" : "var(--muted)");

  // per-point label anchoring, hand-placed so nothing collides at any width
  const labels = [
    { id: "atlas-low", dx: 12, dy: -22, anchor: "start" },
    { id: "atlas-medium", dx: 14, dy: 26, anchor: "start" },
    { id: "atlas-high", dx: 24, dy: -18, anchor: "start" },
    { id: "atlas-xhigh", dx: 14, dy: -2, anchor: "start" },
    { id: "graphify", dx: 12, dy: 4, anchor: "start" },
    { id: "raw-file", dx: 12, dy: 18, anchor: "start" },
  ];

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width="100%"
      role="img"
      aria-label="Efficiency frontier: answer accuracy (F1) versus context tokens for six context sources. Atlas high sits in the ideal top-left quadrant, matching the maximum-detail level's F1 at roughly a tenth of its tokens."
      style={{ display: "block" }}
    >
      {/* ideal quadrant — a soft corner glow, not a box: hard edges read as a
          rendering glitch and a fixed-width border clips the label on wider
          font stacks */}
      <defs>
        <radialGradient id="idealGlow" cx="0" cy="0" r="1">
          <stop offset="0" stopColor="rgba(37,99,235,0.11)" />
          <stop offset="1" stopColor="rgba(37,99,235,0)" />
        </radialGradient>
      </defs>
      <rect x={L} y={T} width={x(120) - L} height={y(0.55) - T} fill="url(#idealGlow)" />
      {/* quadrant caption sits at the BOTTOM of the glow: the top-left corner
          belongs to the Atlas-high point and its label */}
      <text x={L + 10} y={y(0.55) - 19} className="mono" fontSize="10" fontWeight="700" fill="var(--primary)" letterSpacing="0.14em">
        IDEAL
      </text>
      <text x={L + 10} y={y(0.55) - 5} className="mono" fontSize="9.5" fill="var(--primary-dim)">
        accurate & cheap
      </text>

      {/* grid + axes */}
      {yTicks.map((t) => (
        <g key={`y${t}`}>
          <line x1={L} x2={R} y1={y(t)} y2={y(t)} stroke="var(--grid)" strokeWidth="1" />
          <text x={L - 8} y={y(t) + 4} textAnchor="end" className="mono" fontSize="10" fill="var(--faint)">
            {t.toFixed(2)}
          </text>
        </g>
      ))}
      {xTicks.map((t) => (
        <text key={`x${t}`} x={x(t)} y={B + 20} textAnchor="middle" className="mono" fontSize="10" fill="var(--faint)">
          {t}
        </text>
      ))}
      <line x1={L} x2={R} y1={B} y2={B} stroke="var(--line-strong)" strokeWidth="1" />
      <line x1={L} x2={L} y1={T} y2={B} stroke="var(--line-strong)" strokeWidth="1" />
      <text x={(L + R) / 2} y={H - 6} textAnchor="middle" className="mono" fontSize="10.5" fill="var(--muted)" letterSpacing="0.1em">
        AVG CONTEXT TOKENS PER QUERY →
      </text>
      <text x={14} y={(T + B) / 2} textAnchor="middle" className="mono" fontSize="10.5" fill="var(--muted)" letterSpacing="0.1em" transform={`rotate(-90 14 ${(T + B) / 2})`}>
        ANSWER ACCURACY (F1) ↑
      </text>

      {/* high → xhigh: identical F1, an order of magnitude more tokens */}
      <line x1={P["atlas-high"].px + 8} x2={P["atlas-xhigh"].px - 8} y1={P["atlas-high"].py} y2={P["atlas-xhigh"].py} stroke="var(--line-strong)" strokeDasharray="3 5" />
      <text x={(P["atlas-high"].px + P["atlas-xhigh"].px) / 2 + 20} y={P["atlas-high"].py + 16} textAnchor="middle" className="mono" fontSize="9.5" fill="var(--faint)">
        same F1 · {xFactor}× the tokens
      </text>

      {/* points */}
      {frontier.map((p) => {
        const pt = P[p.id];
        const lb = labels.find((l) => l.id === p.id);
        return (
          <g key={p.id}>
            {p.star && (
              <>
                <circle cx={pt.px} cy={pt.py} r={13} fill="none" stroke="var(--primary)" strokeOpacity="0.45" />
                <circle cx={pt.px} cy={pt.py} r={19} fill="none" stroke="var(--primary)" strokeOpacity="0.16" />
              </>
            )}
            <circle cx={pt.px} cy={pt.py} r={p.star ? 6.5 : 5} fill={color(p)} stroke="var(--bg)" strokeWidth="1.5" />
            <text
              x={pt.px + lb.dx}
              y={pt.py + lb.dy}
              textAnchor={lb.anchor}
              className="mono"
              fontSize={p.star ? 12 : 10.5}
              fontWeight={p.star ? 700 : 500}
              fill={p.star ? "var(--text)" : "var(--muted)"}
            >
              {p.label}
            </text>
            <text
              x={pt.px + lb.dx}
              y={pt.py + lb.dy + 13}
              textAnchor={lb.anchor}
              className="mono"
              fontSize="9.5"
              fill={p.star ? "var(--primary)" : "var(--faint)"}
            >
              {p.f1.toFixed(2)} F1 · {Math.round(p.tokens)} tok
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function Hero({ data }) {
  const r = data.report;
  const f = data.fresh;
  const h = r.headline;
  return (
    <section id="hero" data-testid="hero" className="measure-grid" aria-labelledby="hero-title">
      <div className="shell pb-14 pt-14 lg:pb-20 lg:pt-20">
        <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
          <div className="min-w-0">
            <div className="kicker" style={{ color: "var(--primary)" }}>
              Aziron Atlas · {r.label}
            </div>
            <h1
              id="hero-title"
              className="mt-4 text-balance font-semibold tracking-tight"
              style={{ fontSize: "clamp(30px,4.6vw,50px)", lineHeight: 1.05, letterSpacing: "-0.02em" }}
            >
              A better answer,
              <br />
              <span style={{ color: "var(--primary)" }}>for a fraction of the tokens.</span>
            </h1>
            <p className="mt-5 max-w-xl" style={{ fontSize: 16, lineHeight: 1.65, color: "var(--muted)" }}>
              When a coding agent asks <span className="mono" style={{ color: "var(--text)" }}>“who calls this function?”</span>,
              Atlas answers in {h.tokensPooled}× fewer tokens than the graph tool across a seven-repository
              matrix — and answers <em>better</em>: caller-F1 {h.atlasF1.toFixed(3)} against {h.graphifyF1.toFixed(3)},
              scored by a real model over 37 constructed-truth fixtures.
            </p>

            <div className="mt-8 grid grid-cols-2 gap-x-6 gap-y-7 sm:grid-cols-4">
              <StatBig value={<CountUp value={h.tokensPooled} decimals={2} suffix="×" />} label="Fewer answer tokens" sub="pooled · 7 repos" accent="var(--primary)" />
              <StatBig value={<CountUp value={h.atlasF1} decimals={3} />} label="Caller F1" sub={`graph tool ${h.graphifyF1.toFixed(3)}`} />
              <StatBig value={<CountUp value={h.tokensPerLanguageMean} decimals={2} suffix="×" />} label="Per-language mean" sub={`median ${h.tokensPerLanguageMedian}× · worst ${h.tokensWorstRatio}×`} />
              <StatBig value={<CountUp value={r.efficiency.xCheaper} decimals={1} suffix="×" />} label="Default vs max detail" sub="identical F1" />
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-2" data-testid="fresh-chips">
              <span className="mono" style={{ fontSize: 11, color: "var(--faint)", letterSpacing: "0.1em" }}>
                CORROBORATED —
              </span>
              <FreshChip>{f.saturation.perfect}/{f.saturation.total} langs fixture-perfect</FreshChip>
              <FreshChip title={f.lspTruth.label}>gopls-truth F1 {f.lspTruth.meanF1.toFixed(3)} · Aug 2026</FreshChip>
              {data.agentBench && (
                <FreshChip title={data.agentBench.label}>
                  agent-harness F1 {[...new Set(Object.values(data.agentBench.atlasF1))].map((v) => v.toFixed(3)).join(" / ")} · both CLIs · {data.agentBench.date}
                </FreshChip>
              )}
              {data.agentBenchLanguages && (
                <FreshChip title={data.agentBenchLanguages.label}>
                  {data.agentBenchLanguages.verdict.pass}/{data.agentBenchLanguages.verdict.total} agent × language cells · {data.agentBenchLanguages.languages.length} languages
                </FreshChip>
              )}
              <span className="mono hidden sm:inline" style={{ fontSize: 11, color: "var(--faint)" }}>
                Linux re-run (Aug) · agent runs (Oct)
              </span>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a href="#install" className="btn btn-primary focusring" style={{ textDecoration: "none" }}>
                Get Atlas <ArrowRight className="h-4 w-4" aria-hidden />
              </a>
              <a href="#evidence" className="btn btn-ghost focusring" style={{ textDecoration: "none" }}>
                Inspect the evidence
              </a>
              <span className="mono" style={{ fontSize: 11.5, color: "var(--faint)" }}>
                {r.method.cells} cells · {r.method.modelCalls} model calls · scored by {r.method.scoringModel}
              </span>
            </div>
          </div>

          <div className="panel min-w-0 p-4 sm:p-5" data-testid="frontier">
            <div className="mb-2 flex items-center justify-between gap-3">
              <div className="kicker">The efficiency frontier · 37 languages</div>
              <EvidenceTag kind="fixture-truth" />
            </div>
            <FrontierChart frontier={r.frontier} />
            <p className="mt-2" style={{ fontSize: 12, lineHeight: 1.55, color: "var(--faint)" }}>
              Every context source an agent could be handed, placed by accuracy against cost. Atlas high owns the ideal
              quadrant; xhigh scores an identical F1 for {r.efficiency.xCheaper}× the tokens. The raw file is the
              positive control — it contains the answer by construction, so its 1.000 checks the judge rather than
              beating anyone.
            </p>
          </div>
        </div>

        {/* jump strip — where to dig in (fills the fold on tall screens with content) */}
        <div className="hero-jump" data-reveal>
          {[
            ["01", "#summary", "Executive summary", `${h.f1Advantage}× the caller F1 of the graph tool`],
            ["03", "#languages", "Languages", `${r.perLanguage.length} languages · constructed ground truth`],
            ["04", "#versus", "Head-to-head", `${h.tokensPooled}× fewer answer tokens`],
            ["08", "#agent-languages", "Eight languages", data.agentBenchLanguages ? `${data.agentBenchLanguages.verdict.pass}/${data.agentBenchLanguages.verdict.total} agent × language cells won` : "agent benchmark per language"],
            ["11", "#graph", "Live graph", "query facebook/react right here ❯"],
          ].map(([no, href, t, sub]) => (
            <a className="hj focusring" key={no} href={href}>
              <span className="hj-no">{no}</span>
              <span className="hj-t">{t}</span>
              <span className="hj-s">{sub}</span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ===================== executive summary ================================ */

function MiniPerTokenBars({ table }) {
  const rows = table.filter((r) => ["atlas high", "graph tool", "raw file (positive control)"].includes(r.source));
  const max = Math.max(...rows.map((r) => r.per100));
  return (
    <div className="mt-4 flex flex-col gap-2.5">
      {rows.map((r) => (
        <div key={r.source} className="grid items-center gap-2" style={{ gridTemplateColumns: "86px 1fr 44px" }}>
          <span className="mono truncate" style={{ fontSize: 11, color: "var(--muted)" }}>
            {r.source.replace(" (positive control)", "")}
          </span>
          <div className="h-2.5 rounded-full" style={{ background: "var(--bg2)" }}>
            <div
              className="h-2.5 rounded-full"
              style={{
                width: `${(r.per100 / max) * 100}%`,
                background: r.source === "atlas high" ? "var(--primary)" : r.source === "graph tool" ? "var(--danger)" : "var(--muted)",
                opacity: r.source === "atlas high" ? 1 : 0.75,
              }}
            />
          </div>
          <span className="num text-right" style={{ fontSize: 12 }}>{r.per100.toFixed(2)}</span>
        </div>
      ))}
    </div>
  );
}

function ExecSummary({ data }) {
  const r = data.report;
  const f = data.fresh;
  return (
    <section id="summary" data-testid="summary" className="shell py-16" aria-labelledby="summary-title">
      <SectionHeader id="summary-title" kicker="01 · Executive summary" title="What the numbers say">
        Agents pay for every context token, on every call, across the whole organization — so the real KPI is
        accuracy per token. Four results, each carrying its evidence class and the definition of its metric.
      </SectionHeader>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div className="panel min-w-0 p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="kicker">Accuracy per 100 tokens</div>
            <EvidenceTag kind="LLM-scored" />
          </div>
          <div className="num mt-3" style={{ fontSize: 30, fontWeight: 600, color: "var(--primary)" }}>{r.headline.accPerToken}×</div>
          <p className="mt-1" style={{ fontSize: 13, lineHeight: 1.55, color: "var(--muted)" }}>
            Atlas high delivers {r.headlineTable.find((x) => x.source === "atlas high").per100} F1 per 100 context
            tokens; the graph tool {r.headlineTable.find((x) => x.source === "graph tool").per100}.
          </p>
          <MiniPerTokenBars table={r.headlineTable} />
        </div>

        <div className="panel min-w-0 p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="kicker">More detail buys nothing</div>
            <EvidenceTag kind="LLM-scored" />
          </div>
          <div className="num mt-3" style={{ fontSize: 30, fontWeight: 600 }}>{r.efficiency.xCheaper}× <span style={{ fontSize: 15, color: "var(--muted)" }}>cheaper</span></div>
          <p className="mt-1" style={{ fontSize: 13, lineHeight: 1.55, color: "var(--muted)" }}>
            The shipped default and the maximum-detail level score an <em>identical</em> F1
            of {r.efficiency.highF1.toFixed(3)} — at {r.efficiency.highTok} tokens against {r.efficiency.xhighTok}.
            {" "}{r.efficiency.perfectLangs} of {r.efficiency.totalLangs} languages score a perfect 1.000.
          </p>
          <div className="mt-4">
            <FreshChip>fresh run: {f.saturation.perfect}/{f.saturation.total} languages fixture-perfect</FreshChip>
          </div>
        </div>

        <div className="panel min-w-0 p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="kicker">Holds inside a real agent</div>
            <EvidenceTag kind="LSP-truth" />
          </div>
          <div className="num mt-3" style={{ fontSize: 30, fontWeight: 600 }}>
            {f1fmt(r.goFlagship.rows.find((x) => x.agent === "claude" && x.tool === "Atlas")?.f1)}{" "}
            <span style={{ fontSize: 15, color: "var(--danger)" }}>vs {f1fmt(r.goFlagship.rows.find((x) => x.agent === "claude" && x.tool === "Graph tool")?.f1)}</span>
          </div>
          <p className="mt-1" style={{ fontSize: 13, lineHeight: 1.55, color: "var(--muted)" }}>
            On {r.goFlagship.repo} against gopls call-hierarchy truth ({r.goFlagship.date || "agent run"}{r.goFlagship.atlasRelease ? `, Atlas ${r.goFlagship.atlasRelease}` : ""}), two real agent
            harnesses restricted to one tool each. {r.goFlagship.why.replace(/^A production function[^.]*\.\s*/, "")}
          </p>
          <div className="mt-4">
            <FreshChip title={f.lspTruth.label}>second Go service, gopls truth: {f.lspTruth.meanF1.toFixed(3)} · Aug 2026</FreshChip>
          </div>
        </div>

        <div className="panel min-w-0 p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="kicker">Accuracy you can dial</div>
            <EvidenceTag kind="LLM-scored" />
          </div>
          <div className="num mt-3" style={{ fontSize: 30, fontWeight: 600 }}>1 knob</div>
          <p className="mt-1" style={{ fontSize: 13, lineHeight: 1.55, color: "var(--muted)" }}>
            A single <span className="mono">--detail</span> flag moves the budget from
            a {r.detailKnob.levels[0].tokens}-token stub to a {r.detailKnob.levels[3].tokens}-token
            dump. <span style={{ color: "var(--text)" }}>high</span> is the default, and it is where the curve flattens.
          </p>
          <a href="#knob" className="link mt-4 inline-flex items-center gap-1" style={{ fontSize: 13 }}>
            See the knob <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </a>
        </div>
      </div>

      <div className="panel mt-4 flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between" style={{ borderColor: "var(--warning)", borderStyle: "dashed" }}>
        <p style={{ fontSize: 13, lineHeight: 1.55, color: "var(--muted)" }}>
          <span className="mono" style={{ color: "var(--warning)" }}>WHAT WE RETRACTED — </span>
          this page used to claim <span style={{ textDecoration: "line-through" }}>36× fewer query tokens</span> and
          {" "}<span style={{ textDecoration: "line-through" }}>17× faster queries</span> from a live-repo run. That run
          compared against a build whose caller answers were a two-token placeholder: across 224 answers it named
          zero callers. Every figure on this page is measured against a build that answers.
        </p>
        <a href="#evidence" className="link inline-flex shrink-0 items-center gap-1" style={{ fontSize: 13 }}>
          Full disclosure list <ArrowRight className="h-3.5 w-3.5" aria-hidden />
        </a>
      </div>
    </section>
  );
}

/* ========================= the detail knob ============================== */

function KnobChart({ levels }) {
  const W = 560, H = 330;
  const L = 46, R = 514, T = 30, B = 272;
  const plotW = R - L, plotH = B - T;
  const slot = (i) => L + (i + 0.5) * (plotW / levels.length);
  const yF1 = (v) => B - v * plotH;
  const yTok = (v) => B - (v / 300) * plotH;
  const barW = 52;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="The detail knob: F1 climbs from zero at low to a plateau at high; token cost stays low through high and then jumps by roughly ten times at xhigh for no accuracy gain." style={{ display: "block" }}>
      {[0, 0.25, 0.5, 0.75, 1].map((t) => (
        <g key={t}>
          <line x1={L} x2={R} y1={yF1(t)} y2={yF1(t)} stroke="var(--grid)" />
          <text x={L - 8} y={yF1(t) + 4} textAnchor="end" className="mono" fontSize="10" fill="var(--faint)">{t.toFixed(2)}</text>
        </g>
      ))}
      {[0, 100, 200, 300].map((t) => (
        <text key={t} x={R + 8} y={yTok(t) + 4} textAnchor="start" className="mono" fontSize="10" fill="rgba(217,119,6,0.72)">{t}</text>
      ))}
      <line x1={L} x2={R} y1={B} y2={B} stroke="var(--line-strong)" />

      {/* default halo behind high */}
      <rect x={slot(2) - barW / 2 - 12} y={T - 4} width={barW + 24} height={B - T + 30} rx={10} fill="rgba(37,99,235,0.06)" stroke="rgba(37,99,235,0.3)" strokeDasharray="4 4" />

      {/* token bars */}
      {levels.map((lv, i) => (
        <g key={lv.id}>
          <rect x={slot(i) - barW / 2} y={yTok(lv.tokens)} width={barW} height={Math.max(B - yTok(lv.tokens), 2)} rx={Math.min(5, Math.max(B - yTok(lv.tokens), 2) / 2)} fill="rgba(217,119,6,0.28)" stroke="rgba(217,119,6,0.72)" />
          <text x={slot(i)} y={yTok(lv.tokens) - 7} textAnchor="middle" className="mono" fontSize="11" fontWeight="600" fill="var(--warning)">
            {lv.tokens}t
          </text>
          <text x={slot(i)} y={B + 18} textAnchor="middle" className="mono" fontSize="12" fontWeight={lv.id === "high" ? 700 : 500} fill={lv.id === "high" ? "var(--primary)" : "var(--muted)"}>
            {lv.id}
          </text>
          {lv.id === "high" && (
            <text x={slot(i)} y={B + 34} textAnchor="middle" className="mono" fontSize="9.5" fill="var(--primary)" letterSpacing="0.12em">
              DEFAULT
            </text>
          )}
        </g>
      ))}

      {/* F1 line + dots */}
      <path
        d={levels.map((lv, i) => `${i ? "L" : "M"}${slot(i)},${yF1(lv.f1)}`).join(" ")}
        fill="none"
        stroke="var(--primary)"
        strokeWidth="2.5"
      />
      {levels.map((lv, i) => (
        <g key={`d${lv.id}`}>
          <circle cx={slot(i)} cy={yF1(lv.f1)} r={5.5} fill="var(--primary)" stroke="var(--bg)" strokeWidth="2" />
          <text
            x={slot(i) - 12}
            y={yF1(lv.f1) + (lv.f1 === 0 ? -24 : -10)}
            textAnchor="end"
            className="mono"
            fontSize="11"
            fontWeight="600"
            fill="var(--primary)"
            paintOrder="stroke"
            stroke="var(--surface)"
            strokeWidth="4"
          >
            {lv.f1.toFixed(2)}
          </text>
        </g>
      ))}

      <text x={L} y={16} className="mono" fontSize="10" fill="var(--primary)" letterSpacing="0.12em">F1 (LEFT)</text>
      <text x={R} y={16} textAnchor="end" className="mono" fontSize="10" fill="var(--warning)" letterSpacing="0.12em">CONTEXT TOKENS (RIGHT)</text>
    </svg>
  );
}

function DetailKnob({ data }) {
  const k = data.report.detailKnob;
  const _hi = k.levels.find((l) => l.id === "high");
  const _xhi = k.levels.find((l) => l.id === "xhigh");
  const xFactor = _hi && _xhi ? Math.round((_xhi.tokens / _hi.tokens) * 10) / 10 : null;
  return (
    <section id="knob" data-testid="knob" className="shell py-16" aria-labelledby="knob-title">
      <SectionHeader
        id="knob-title"
        kicker="02 · The detail knob"
        title="One knob, four budgets — accuracy you can dial"
        actions={<EvidenceTag kind="fixture-truth" />}
      >
        <span className="mono" style={{ color: "var(--text)" }}>{k.flag}</span> trades context depth for tokens.
        Accuracy climbs to a plateau at <span className="mono" style={{ color: "var(--primary)" }}>high</span>;
        beyond it, tokens jump {xFactor}× for an identical F1.
      </SectionHeader>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <div className="panel min-w-0 p-4 sm:p-5">
          <KnobChart levels={k.levels} />
          <p className="mt-2" style={{ fontSize: 12, lineHeight: 1.55, color: "var(--faint)" }}>
            Means across all 37 fixture languages, scored by a real model. The teal line is F1 (left axis); amber bars are context
            tokens (right axis).
          </p>
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          {k.levels.map((lv) => (
            <div
              key={lv.id}
              className="panel-raised flex items-start gap-4 p-4"
              style={lv.id === k.defaultLevel ? { borderColor: "var(--primary-dim)", boxShadow: "0 0 0 1px var(--primary-dim)" } : undefined}
            >
              <div className="mono shrink-0 rounded-md px-2 py-1 text-xs font-bold" style={{ background: "var(--bg2)", border: "1px solid var(--line-strong)", color: lv.id === k.defaultLevel ? "var(--primary)" : "var(--muted)" }}>
                {lv.id}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span style={{ fontSize: 13.5, fontWeight: 600 }}>{lv.what}</span>
                  <span className="num" style={{ fontSize: 12.5, color: "var(--muted)" }}>
                    {lv.tokens} tok · F1 {lv.f1.toFixed(2)}
                  </span>
                </div>
                <p className="mt-1" style={{ fontSize: 12.5, lineHeight: 1.5, color: "var(--faint)" }}>{lv.note}</p>
              </div>
            </div>
          ))}
          <div className="panel flex items-center gap-3 p-4" style={{ borderStyle: "dashed" }}>
            <span aria-hidden style={{ color: "var(--primary)", fontSize: 18 }}>⌀</span>
            <p style={{ fontSize: 12.5, lineHeight: 1.55, color: "var(--muted)" }}>{k.floorNote}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ============ languages by maturity — the ladder, viz + table =========== */

const LEVEL_STYLE = {
  L5: { color: "var(--primary)", fill: "rgba(37,99,235,0.12)" },
  L4: { color: "var(--secondary)", fill: "rgba(122,162,255,0.12)" },
  L2: { color: "var(--warning)", fill: "rgba(217,119,6,0.1)" },
  L1: { color: "var(--muted)", fill: "rgba(154,163,179,0.10)" },
};

function LangChip({ lang, level, pending, promoted }) {
  const st = LEVEL_STYLE[level];
  return (
    <span
      className="mono inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5"
      data-testid="maturity-lang"
      title={
        pending ? "fixture-perfect at this commit — stays L2 until a real-repo call-graph run lands"
        : promoted ? "newly promoted: call graph cross-checked against the language's own LSP server on a real public repository (promotion run below)"
        : undefined
      }
      style={{
        fontSize: 12,
        fontWeight: 600,
        color: pending ? "var(--warning)" : "var(--text)",
        background: pending ? "rgba(217,119,6,0.08)" : st.fill,
        border: `1px ${pending ? "dashed" : "solid"} ${pending ? "var(--warning)" : promoted ? "var(--primary)" : "var(--line-strong)"}`,
      }}
    >
      {langLabel(lang)}
      {pending && <span style={{ fontSize: 9, letterSpacing: "0.08em", opacity: 0.85 }}>FIXTURE</span>}
      {promoted && <span style={{ fontSize: 9, letterSpacing: "0.08em", color: "var(--primary)" }}>NEW</span>}
    </span>
  );
}

function MaturityLadder({ maturity }) {
  // A fixture pass is a floor, not a promotion. These four used to be drawn
  // one rung up on the strength of a fixture score; they stay at L2 with a
  // badge that says exactly what the evidence is.
  const pendingSet = new Set(maturity.fixtureOnly.langs);
  const promotedSet = new Set(maturity.promoted?.langs || []);
  const bands = maturity.levels.map((lv) => {
    if (lv.id === "L2") return { ...lv, count: `${lv.langs.length}`, note: `${maturity.fixtureOnly.langs.length} of these are fixture-perfect; ${maturity.fixtureGaps.langs.length} return no callers on the fixture` };
    return { ...lv, count: String(lv.langs.length) };
  });
  const maxCount = Math.max(...bands.map((b) => b.langs.length));
  return (
    <div className="flex flex-col" data-testid="maturity-ladder">
      {bands.map((b, i) => {
        const st = LEVEL_STYLE[b.id];
        const total = b.langs.length;
        return (
          <div key={b.id} className="relative grid gap-4 py-5 md:grid-cols-[210px_minmax(0,1fr)]" style={{ borderTop: i ? "1px solid var(--line)" : "none" }}>
            {/* ladder rail */}
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <span className="mono grid shrink-0 place-items-center rounded-md" style={{ width: 34, height: 34, fontSize: 13, fontWeight: 700, color: st.color, background: st.fill, border: `1px solid ${st.color}` }}>
                  {b.id}
                </span>
                <div className="min-w-0">
                  <div className="truncate" style={{ fontSize: 14, fontWeight: 600 }}>{b.name}</div>
                  <div className="mono truncate" style={{ fontSize: 10.5, color: "var(--faint)", letterSpacing: "0.06em" }}>{b.short}</div>
                </div>
              </div>
              <p className="mt-2" style={{ fontSize: 12, lineHeight: 1.5, color: "var(--muted)" }}>{b.desc}</p>
              <div className="mt-2.5 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full" style={{ background: "var(--bg2)", maxWidth: 120 }}>
                  <div className="h-1.5 rounded-full" style={{ width: `${(total / maxCount) * 100}%`, background: st.color, opacity: 0.85 }} />
                </div>
                <span className="mono" style={{ fontSize: 11, color: st.color, fontWeight: 700 }}>{b.count}</span>
              </div>
            </div>
            {/* the languages */}
            <div className="min-w-0">
              <div className="flex flex-wrap gap-2">
                {b.langs.map((l) => (
                  <LangChip
                    key={l}
                    lang={l}
                    level={b.id}
                    promoted={b.id === "L5" && promotedSet.has(l)}
                    pending={pendingSet.has(l)}
                  />
                ))}
              </div>
              {b.note && (
                <div className="mono mt-2.5" style={{ fontSize: 11, color: "var(--faint)" }}>{b.note}</div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function MaturityTable({ data }) {
  const r = data.report;
  const maturity = r.maturity;
  const [q, setQ] = useState("");
  const freshByLang = useMemo(
    () => Object.fromEntries(data.fresh.perLanguage.map((p) => [p.lang, p])),
    [data]
  );
  const reportByLang = useMemo(
    () => Object.fromEntries(r.perLanguage.map((p) => [p.lang, p])),
    [r]
  );
  const pendingSet = new Set(maturity.fixtureOnly.langs);
  const order = { L5: 0, L4: 1, L2: 2, L1: 3 };
  const rows = useMemo(() => {
    const out = [];
    for (const lv of maturity.levels) {
      for (const lang of lv.langs) {
        out.push({ lang, level: lv.id, sortLevel: order[lv.id], pending: pendingSet.has(lang) });
      }
    }
    return out
      .filter((x) => !q || x.lang.includes(q.toLowerCase()) || langLabel(x.lang).toLowerCase().includes(q.toLowerCase()))
      .sort((a, b) => a.sortLevel - b.sortLevel || a.lang.localeCompare(b.lang));
  }, [q, maturity]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <input
          className="field focusring"
          style={{ maxWidth: 280 }}
          placeholder={`Filter ${maturity.totalCodeLanguages} languages…`}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Filter languages"
        />
        <span className="mono" style={{ fontSize: 11.5, color: "var(--faint)" }}>
          report columns: native, LLM-scored · fresh column: Linux deterministic re-run
        </span>
      </div>
      <div className="tablewrap" style={{ maxHeight: 520, overflowY: "auto" }}>
        <table className="dtable" data-testid="maturity-table" style={{ minWidth: 760 }}>
          <thead>
            <tr>
              <th>language</th>
              <th>maturity</th>
              <th>atlas F1 (report)</th>
              <th>tokens</th>
              <th>graph tool F1</th>
              <th>fresh F1 (linux)</th>
              <th>status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((x) => {
              const rep = reportByLang[x.lang];
              const fr = freshByLang[x.lang];
              const st = LEVEL_STYLE[x.level] || LEVEL_STYLE.L1;
              return (
                <tr key={x.lang}>
                  <td className="num" style={{ fontWeight: 600 }}>{langLabel(x.lang)}</td>
                  <td>
                    <span className="chip" style={{ borderColor: x.pending ? "var(--warning)" : st.color, color: x.pending ? "var(--warning)" : st.color, borderStyle: x.pending ? "dashed" : "solid" }}>
                      {x.pending ? `${x.level} · fixture-perfect only` : x.level}
                    </span>
                  </td>
                  <td className="num" style={{ color: rep ? (rep.atlasF1 === 1 ? "var(--primary)" : "var(--danger)") : "var(--faint)" }}>
                    {rep ? rep.atlasF1.toFixed(3) : "—"}
                  </td>
                  <td className="num" style={{ color: "var(--muted)" }}>{rep ? rep.atlasTok : "—"}</td>
                  <td className="num" style={{ color: "var(--muted)" }}>{rep ? rep.graphF1.toFixed(3) : "—"}</td>
                  <td className="num" style={{ color: fr ? (fr.f1 === 1 ? "var(--primary)" : "var(--danger)") : "var(--faint)" }}>
                    {fr ? fr.f1.toFixed(3) : "—"}
                  </td>
                  <td style={{ fontSize: 12, color: "var(--muted)" }}>
                    {x.pending ? "fixture-perfect · no real-repo proof" : rep ? rep.status : "beyond the 37-language benchmark set"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const VERDICT_STYLE = {
  promoted: { label: "PROMOTED → L5", color: "var(--primary)" },
  recovered: { label: "RECOVERED → L5", color: "var(--primary)" },
  held: { label: "HELD → L5", color: "var(--secondary)" },
  retracted: { label: "RETRACTED ← L5", color: "var(--danger)" },
  "honest-fail": { label: "honest fail · stays L4", color: "var(--warning)" },
  carried: { label: "carried · no claim", color: "var(--faint)" },
};

function L5PromotionPanel({ l5run }) {
  const passed = l5run.rows.filter((r) => r.pass);
  const med = l5run.medians;
  const fmtX = (x) => (x == null ? "–" : x >= 100 ? `${Math.round(x)}×` : `${x}×`);
  return (
    <div className="panel mt-6 p-5 sm:p-6" data-testid="l5-promotion">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 style={{ fontSize: 15, fontWeight: 700 }}>{l5run.label}</h3>
        <span className="mono" style={{ fontSize: 11, color: "var(--faint)" }}>
          gate: ≥{l5run.gate.min_symbols} symbols · F1 ≥ {l5run.gate.mean_f1} · precision ≥ {l5run.gate.mean_precision}
        </span>
      </div>
      <p className="mt-2" style={{ fontSize: 12.5, lineHeight: 1.6, color: "var(--muted)" }}>
        Each candidate language’s <em>who-calls</em> answers are cross-checked against the language’s own
        LSP server on a real public repository — the same evidence class that graded the original seven
        L5 languages. Truth prefers <span className="mono">callHierarchy</span>; servers without it use
        references with documentSymbol enclosure, call-shaped sites only. Both sides are restricted to
        textually-defined callers (macro-expanded names are listed, not scored), and an extra caller only
        counts against precision when no textual call site corroborates it — every excusal ships in the
        raw artifact. Scoring is a deterministic set comparison; no LLM anywhere.
      </p>
      <div className="mt-3 mb-4 flex flex-wrap gap-2">
        <span className="chip" style={{ borderColor: "var(--primary)", color: "var(--primary)" }}>
          {passed.length} of {l5run.rows.length} scored lanes clear the gate
        </span>
        {l5run.verdicts.retracted.length > 0 && (
          <span className="chip" style={{ borderColor: "var(--danger)", color: "var(--danger)" }}>
            {l5run.verdicts.retracted.join(", ")} RETRACTED from L5
          </span>
        )}
        {l5run.verdicts.honestFail.length > 0 && (
          <span className="chip" style={{ borderColor: "var(--warning)", color: "var(--warning)" }}>
            {l5run.verdicts.honestFail.join(", ")} honest fail — published anyway
          </span>
        )}
        <span className="chip" style={{ borderColor: "var(--warning)", color: "var(--warning)" }}>
          {l5run.carriedRows.length} carried rows — no claim at this commit
        </span>
        {med.xServeLatGraphify != null && (
          <span className="chip">{fmtX(med.xServeLatGraphify)} faster than the graph tool per query (warm Atlas daemon vs its CLI — it has no daemon mode; CLI-vs-CLI {fmtX(med.xLatGraphify)})</span>
        )}
        {med.xLatLspCold != null && (
          <span className="chip">{fmtX(med.xLatLspCold)} faster than spawning the reference server per session</span>
        )}
        {med.xTokLsp != null && (
          <span className="chip">{fmtX(med.xTokLsp)} fewer answer tokens than the reference server’s JSON</span>
        )}
        {med.xTokRawRead != null && (
          <span className="chip">{fmtX(med.xTokRawRead)} fewer tokens than reading the implicated files</span>
        )}
      </div>
      <div style={{ overflowX: "auto" }}>
        <table className="dtable" data-testid="l5-promotion-table" style={{ minWidth: 980 }}>
          <thead>
            <tr>
              <th>language</th><th>repository</th><th>reference truth</th><th>mode</th>
              <th className="num">syms</th><th className="num">F1</th><th className="num">P</th><th className="num">R</th>
              <th className="num">atlas warm/CLI ms</th><th className="num">LSP cold ms</th>
              <th className="num">graph CLI ms</th><th className="num">tok ×LSP</th><th className="num">tok ×read</th>
              <th>verdict</th>
            </tr>
          </thead>
          <tbody>
            {l5run.rows.map((r) => (
              <tr key={r.lang}>
                <td className="mono">{langLabel(r.lang)}</td>
                <td className="mono">{r.repo ? <a className="focusring" href={`https://github.com/${r.repo}`} target="_blank" rel="noreferrer">{r.repo}</a> : "–"}</td>
                <td className="mono">{r.reference}</td>
                <td className="mono">{r.mode}</td>
                <td className="num">{r.symbols}</td>
                <td className="num" style={{ color: r.f1 >= 0.9 ? "var(--primary)" : "var(--warning)", fontWeight: 700 }}>{r.f1?.toFixed(3)}</td>
                <td className="num">{r.precision?.toFixed(3)}</td>
                <td className="num">{r.recall?.toFixed(3)}</td>
                <td className="num">{r.atlasServeMs != null ? `${r.atlasServeMs} / ${r.atlasCliMs}` : r.atlasCliMs}</td>
                <td className="num">{r.lspColdMs != null ? Math.round(r.lspColdMs).toLocaleString() : "–"}</td>
                <td className="num">{r.graphifyMs ?? "–"}</td>
                <td className="num">{fmtX(r.xTokLsp)}</td>
                <td className="num">{fmtX(r.xTokRawRead)}</td>
                <td className="mono" style={{ color: VERDICT_STYLE[r.verdict]?.color || "var(--muted)", fontWeight: 700 }}>
                  {VERDICT_STYLE[r.verdict]?.label || (r.pass ? "PASS → L5" : "stays L4")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3" style={{ fontSize: 12, lineHeight: 1.6, color: "var(--faint)" }}>
        Latency lanes are compared like-for-like and labeled: Atlas CLI vs graph-tool CLI (both cold
        process spawns); warm Atlas daemon (the MCP path agents actually use) vs the reference server’s
        per-session spawn — the reference servers are precise by construction and remain the accuracy
        target, but they are session tools, not query daemons. Languages that missed the gate stay L4
        with their numbers shown — nothing is promoted on a partial score.
      </p>

      <div className="hairline mt-5 pt-5">
        <div className="kicker mb-3">Every lane, in one line</div>
        <ul className="flex flex-col gap-2.5" style={{ fontSize: 12.5, lineHeight: 1.6, color: "var(--muted)" }}>
          {l5run.rows.filter((r) => r.copy).map((r) => (
            <li key={r.lang} className="flex gap-2.5">
              <span
                className="mono shrink-0"
                style={{ color: VERDICT_STYLE[r.verdict]?.color || "var(--muted)", fontWeight: 700, minWidth: 76 }}
              >
                {langLabel(r.lang)}
              </span>
              <span>{r.copy}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="hairline mt-5 pt-5 flex flex-col gap-2" style={{ fontSize: 12, lineHeight: 1.6, color: "var(--faint)" }}>
        <p><span className="mono" style={{ color: "var(--primary)" }}>REPRODUCED — </span>{l5run.reproduction}</p>
        <p><span className="mono" style={{ color: "var(--warning)" }}>BRACKETED — </span>{l5run.honestyBracket}</p>
        <p><span className="mono" style={{ color: "var(--warning)" }}>CARRIED — </span>{l5run.carriedNote}{" "}
          <span className="mono">{l5run.carriedRows.map((c) => `${c.lang} (${c.status})`).join(", ")}</span>
        </p>
      </div>
    </div>
  );
}

function MaturitySection({ data }) {
  const maturity = data.report.maturity;
  const [view, setView] = useState("ladder");
  const l5 = maturity.levels.find((l) => l.id === "L5").langs.length;
  const l4 = maturity.levels.find((l) => l.id === "L4").langs.length;
  return (
    <section id="languages" data-testid="languages" className="py-16" style={{ background: "var(--bg2)" }} aria-labelledby="languages-title">
      <div className="shell">
        <SectionHeader
          id="languages-title"
          kicker="03 · Language maturity"
          title={`${maturity.totalCodeLanguages} code languages, graded by proof — not by claim`}
          actions={
            <div className="seg" role="tablist" aria-label="Maturity view">
              {[["ladder", "Ladder"], ["table", "Table"]].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  data-testid={`maturity-view-${key}`}
                  className="seg-btn focusring"
                  data-active={view === key}
                  aria-selected={view === key}
                  onClick={() => setView(key)}
                >
                  {label}
                </button>
              ))}
            </div>
          }
        >
          Every language sits on a five-level ladder by how much independent evidence backs its call graph —
          from “indexed” to “validated against a language server”. {maturity.note} Atlas also indexes
          ~{maturity.contentFormats} content formats (JSON, YAML, HTML, PDF, …) for search.
        </SectionHeader>

        <div className="mb-6 flex flex-wrap gap-2">
          <span className="chip" style={{ borderColor: "var(--primary)", color: "var(--primary)" }}>{l5} reference-validated</span>
          {maturity.promoted?.langs?.length ? (
            <span className="chip" style={{ borderColor: "var(--primary)", color: "var(--primary)" }}>
              +{maturity.promoted.langs.length} newly promoted — LSP-truth on real repos
            </span>
          ) : null}
          <span className="chip" style={{ borderColor: "var(--secondary)", color: "var(--secondary)" }}>{l4} real-repo call graph</span>
          {maturity.promoted?.removedSinceLastPublished?.length ? (
            <span className="chip" style={{ borderColor: "var(--danger)", color: "var(--danger)" }}>
              −{maturity.promoted.removedSinceLastPublished.length} retracted: {maturity.promoted.removedSinceLastPublished.join(", ")}
            </span>
          ) : null}
          <span className="chip" style={{ borderColor: "var(--warning)", color: "var(--warning)", borderStyle: "dashed" }}>
            {maturity.fixtureOnly.langs.length} fixture-perfect only
          </span>
          <FreshChip title={maturity.requalification.why}>
            fixture run at this commit: {data.fresh.saturation.perfect}/{data.fresh.saturation.total}
          </FreshChip>
        </div>

        <div className="panel p-5 sm:p-6">
          {view === "ladder" ? <MaturityLadder maturity={maturity} /> : <MaturityTable data={data} />}
        </div>

        {data.l5run && <L5PromotionPanel l5run={data.l5run} />}

        <div className="panel mt-4 p-5" style={{ borderColor: "var(--danger)", borderStyle: "dashed" }}>
          <div className="kicker mb-2" style={{ color: "var(--danger)" }}>
            Requalified — what this page used to claim about {maturity.requalification.wasClaimedFor.length} languages
          </div>
          <p style={{ fontSize: 12.5, lineHeight: 1.6, color: "var(--muted)" }}>
            This page asserted “<em>{maturity.requalification.wasClaimed}</em>” for{" "}
            <span className="mono">{maturity.requalification.wasClaimedFor.join(", ")}</span>.
            {" "}{maturity.requalification.why} True for{" "}
            <span className="mono" style={{ color: "var(--primary)" }}>{maturity.requalification.isTrueFor.join(", ")}</span>;
            {" "}false for{" "}
            <span className="mono" style={{ color: "var(--danger)" }}>{maturity.requalification.isFalseFor.join(", ")}</span>.
          </p>
          <p className="mt-2" style={{ fontSize: 12.5, lineHeight: 1.6, color: "var(--muted)" }}>
            {maturity.requalification.rubyNote}
          </p>
          <p className="mt-2" style={{ fontSize: 12.5, lineHeight: 1.6, color: "var(--muted)" }}>
            <span className="mono" style={{ color: "var(--danger)" }}>DART — </span>{maturity.retracted.why}
            {" "}Published: {maturity.retracted.publishedF1}. Honest: {maturity.retracted.honestF1} (precision {maturity.retracted.honestPrecision}).
          </p>
        </div>
        <p className="mt-4" style={{ fontSize: 12.5, lineHeight: 1.6, color: "var(--faint)" }}>
          <span className="mono" style={{ color: "var(--warning)" }}>FIXTURE</span> ={" "}
          {maturity.fixtureOnly.evidence}
        </p>
      </div>
    </section>
  );
}

/* ================= head-to-head vs the graph tool ======================= */

function WinMap({ perLanguage, fresh }) {
  const cls = (p) => {
    const g = p.graphF1 >= 0.9;
    if (p.atlasF1 === 1 && !g) return "atlas";
    if (p.atlasF1 === 1 && g) return "both";
    if (p.atlasF1 < 1 && g) return "graph";
    return "neither";
  };
  const C = {
    atlas: { bg: "rgba(37,99,235,0.14)", border: "var(--primary)", label: "Atlas only" },
    both: { bg: "rgba(122,162,255,0.14)", border: "var(--secondary)", label: "both perfect" },
    graph: { bg: "rgba(217,119,6,0.12)", border: "var(--warning)", label: "graph tool only (full-source dump)" },
    neither: { bg: "transparent", border: "var(--line-strong)", label: "neither (report) — fixed in fresh run" },
  };
  const counts = { atlas: 0, both: 0, graph: 0, neither: 0 };
  perLanguage.forEach((p) => counts[cls(p)]++);
  return (
    <div>
      <div className="grid gap-1.5" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(86px, 1fr))" }} data-testid="winmap">
        {perLanguage.map((p) => {
          const k = cls(p);
          return (
            <div
              key={p.lang}
              className="mono rounded-md px-1.5 py-1.5 text-center"
              title={`${langLabel(p.lang)} — atlas F1 ${p.atlasF1.toFixed(2)} @ ${p.atlasTok} tok · graph ${p.graphF1.toFixed(2)} @ ${p.graphTok} tok`}
              style={{ fontSize: 11, fontWeight: 600, background: C[k].bg, border: `1px solid ${C[k].border}`, color: k === "neither" ? "var(--faint)" : "var(--text)" }}
            >
              {langLabel(p.lang)}
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        {Object.entries(C).map(([k, v]) => (
          <span key={k} className="inline-flex items-center gap-1.5" style={{ fontSize: 12, color: "var(--muted)" }}>
            <span aria-hidden style={{ width: 10, height: 10, borderRadius: 3, background: v.bg, border: `1px solid ${v.border}`, display: "inline-block" }} />
            {counts[k]} {v.label}
          </span>
        ))}
      </div>
      <div className="mt-3">
        <FreshChip>fresh Linux run: {fresh.saturation.perfect}/{fresh.saturation.total} fixture-perfect — the remaining {fresh.saturation.stillFailing.length} ({fresh.saturation.stillFailing.join(", ")}) return no callers</FreshChip>
      </div>
    </div>
  );
}

function Versus({ data }) {
  const sc = data.report.scorecard;
  const f = data.fresh;
  return (
    <section id="versus" data-testid="versus" className="shell py-16" aria-labelledby="versus-title">
      <SectionHeader id="versus-title" kicker="04 · Head-to-head" title="Atlas vs Graphify — the scorecard">
        Graphify is the only other tool that covers every language from one binary, so it is the honest incumbent
        to beat. Accuracy comes from the fixture sweep; tokens and latency from a seven-repository matrix where both
        binaries ran on one host in one pass. Every ratio is over queries BOTH tools answered — a query one tool
        missed is excluded, not scored as a win.
      </SectionHeader>

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {sc.stats.map((s) => (
          <div key={s.label} className="panel p-5 text-center">
            <div className="num" style={{ fontSize: "clamp(22px,2.6vw,30px)", fontWeight: 700, color: "var(--primary)" }}>{s.value}</div>
            <div className="kicker mt-2" style={{ letterSpacing: "0.1em" }}>{s.label}</div>
            {s.sub && <div className="mono mt-1" style={{ fontSize: 10.5, color: "var(--faint)" }}>{s.sub}</div>}
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-start">
        <div className="tablewrap min-w-0">
          <table className="dtable" style={{ minWidth: 640 }}>
            <thead>
              <tr>
                <th>metric</th>
                <th>atlas</th>
                <th>graphify</th>
                <th>advantage</th>
                <th>evidence</th>
              </tr>
            </thead>
            <tbody>
              {sc.rows.map((r) => (
                <tr key={r.metric}>
                  <td style={{ fontWeight: 600, fontSize: 12.5 }}>{r.metric}</td>
                  <td className="num" style={{ color: "var(--primary)" }}>{r.atlas}</td>
                  <td className="num" style={{ color: "var(--muted)" }}>{r.graphify}</td>
                  <td className="num" style={{ color: "var(--text)" }}>{r.advantage}</td>
                  <td className="mono" style={{ fontSize: 11, color: "var(--faint)" }}>{r.evidence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <div className="panel p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="kicker">Who resolves callers, per language</div>
              <EvidenceTag kind="fixture-truth" />
            </div>
            <WinMap perLanguage={data.report.perLanguage} fresh={f} />
          </div>
          <div className="panel p-4" style={{ borderStyle: "dashed" }}>
            <p style={{ fontSize: 12.5, lineHeight: 1.6, color: "var(--muted)" }}>
              <span className="mono" style={{ color: "var(--primary)" }}>DETERMINISTIC — </span>{sc.note}
            </p>
            <div className="mt-3">
              <FreshChip>fresh Linux run: Atlas median {f.latency.atlasMedianMs} ms per query — no competitor ratio, the graph tool is not installed on that host</FreshChip>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ==================== the tool field (landscape) ======================== */

function FieldChart({ field }) {
  const rows = [...field].sort((a, b) => a.indexS - b.indexS);
  const W = 580;
  const rowH = 30, T = 34, B = 34, L = 128, R = 560;
  const H = T + rows.length * rowH + B;
  const lo = Math.log10(0.01), hi = Math.log10(20);
  const x = (v) => L + ((Math.log10(v) - lo) / (hi - lo)) * (R - L);
  const ticks = [0.01, 0.1, 1, 10];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Index and build time across the tool field on a log scale. Atlas cold build 0.28 seconds is among the fastest; its warm re-index 0.03 seconds is far ahead; jdtls and scip-java take 9 to 11 seconds." style={{ display: "block" }}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={x(t)} x2={x(t)} y1={T - 10} y2={H - B + 6} stroke="var(--grid)" />
          <text x={x(t)} y={H - B + 22} textAnchor="middle" className="mono" fontSize="10" fill="var(--faint)">
            {t < 1 ? `${t}s` : `${t}s`}
          </text>
        </g>
      ))}
      <text x={R} y={16} textAnchor="end" className="mono" fontSize="10" fill="var(--muted)" letterSpacing="0.1em">
        INDEX / BUILD TIME · LOG SCALE · LOWER IS BETTER
      </text>
      {rows.map((r, i) => {
        const yMid = T + i * rowH + rowH / 2;
        const isAtlas = r.tool === "atlas";
        const barColor = isAtlas ? "var(--primary)" : r.tool === "graphify" ? "var(--danger)" : "var(--muted)";
        return (
          <g key={r.tool}>
            <text x={L - 10} y={yMid + 3.5} textAnchor="end" className="mono" fontSize="11.5" fontWeight={isAtlas ? 700 : 500} fill={isAtlas ? "var(--primary)" : "var(--muted)"}>
              {r.tool}
            </text>
            <line x1={x(0.01)} x2={x(r.indexS)} y1={yMid} y2={yMid} stroke={barColor} strokeWidth={isAtlas ? 7 : 5} strokeLinecap="round" opacity={isAtlas ? 1 : 0.55} />
            <circle cx={x(r.indexS)} cy={yMid} r={isAtlas ? 5 : 4} fill={barColor} />
            {r.warmS && (
              <>
                <circle cx={x(r.warmS)} cy={yMid} r={4.5} fill="var(--bg)" stroke="var(--primary)" strokeWidth="2" />
                <text x={x(r.warmS)} y={yMid - 9} textAnchor="middle" className="mono" fontSize="9" fill="var(--primary)">
                  warm {r.warmS}s
                </text>
              </>
            )}
            <text x={x(r.indexS) + 10} y={yMid + 3.5} className="mono" fontSize="10.5" fill={isAtlas ? "var(--text)" : "var(--faint)"}>
              {r.indexS}s
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function FieldSection({ data }) {
  const field = data.report.field;
  return (
    <section id="field" data-testid="field" className="shell py-16" aria-labelledby="field-title">
      <SectionHeader id="field-title" kicker="05 · The whole field" title="Not just Graphify — LSP servers and SCIP indexers too" actions={<EvidenceTag kind="perf-only" />}>
        The real comparison set is the whole code-intelligence stack, measured over the 7 languages every tool can
        attempt. Atlas and Graphify are the only one-install, all-language tools; the rest are per-language authorities.
      </SectionHeader>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div className="tablewrap min-w-0">
          <table className="dtable" style={{ minWidth: 520 }}>
            <thead>
              <tr>
                <th>tool</th>
                <th>type</th>
                <th>coverage</th>
                <th>one tool?</th>
              </tr>
            </thead>
            <tbody>
              {field.map((t) => (
                <tr key={t.tool}>
                  <td className="num" style={{ fontWeight: 600, color: t.tool === "atlas" ? "var(--primary)" : "var(--text)" }}>{t.tool}</td>
                  <td style={{ fontSize: 12.5, color: "var(--muted)" }}>{t.type}</td>
                  <td>
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-20 overflow-hidden rounded-full" style={{ background: "var(--bg2)" }}>
                        <div className="h-1.5 rounded-full" style={{ width: `${(t.langs / 7) * 100}%`, background: t.tool === "atlas" ? "var(--primary)" : "var(--muted)" }} />
                      </div>
                      <span className="num" style={{ fontSize: 12 }}>{t.langs}/7</span>
                    </div>
                  </td>
                  <td>
                    {t.oneTool ? (
                      <span className="chip" style={{ borderColor: "var(--success)", color: "var(--success)" }}>yes</span>
                    ) : (
                      <span className="chip">no</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="panel min-w-0 p-4 sm:p-5">
          <FieldChart field={field} />
        </div>
      </div>

      <p className="mt-5 max-w-4xl" style={{ fontSize: 13, lineHeight: 1.6, color: "var(--muted)" }}>
        {data.report.fieldNote}
      </p>
    </section>
  );
}

/* ================== real-repository proof =============================== */

function FlagshipBars({ flagship, agent }) {
  // One agent per chart: the two harnesses use different tokenizers, so their
  // absolute token totals are not comparable and must never share an axis.
  const rows = flagship.rows.filter((r) => r.agent === agent);
  const max = Math.max(...rows.map((r) => r.f1));
  return (
    <div className="mt-5 flex items-end justify-around gap-4">
      {rows.map((r) => {
        const isAtlas = r.tool === "Atlas";
        const h = Math.max((r.f1 / max) * 118, 4);
        return (
          <div key={r.agent + r.tool} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-2">
            <span className="num" style={{ fontSize: 15, fontWeight: 700, color: isAtlas ? "var(--primary)" : "var(--muted)" }}>
              {r.f1.toFixed(3)}
            </span>
            <div
              className="w-full rounded-t-md"
              style={{
                maxWidth: 84,
                height: h,
                background: isAtlas ? "var(--primary)" : "var(--surface-raised)",
                border: `1px solid ${isAtlas ? "var(--primary)" : "var(--line-strong)"}`,
                opacity: isAtlas ? 0.9 : 1,
              }}
            />
            <div className="mono truncate" style={{ fontSize: 11, color: "var(--muted)" }}>{r.tool}</div>
            <div className="mono" style={{ fontSize: 10, color: "var(--faint)" }}>{num(r.tokens)} tok</div>
          </div>
        );
      })}
    </div>
  );
}

function LatencyScatter({ liveRepos, medianMs }) {
  const pts = liveRepos.filter((r) => r.perQueryMs != null && r.symbols > 0);
  const W = 560, H = 280;
  const L = 46, R = 546, T = 20, B = 232;
  const lo = Math.log10(10), hi = Math.log10(2000000);
  const x = (s) => L + ((Math.log10(Math.max(s, 10)) - lo) / (hi - lo)) * (R - L);
  const yMax = Math.max(16, Math.ceil(Math.max(...pts.map((p) => p.perQueryMs)) / 4) * 4);
  const y = (ms) => B - (Math.min(ms, yMax) / yMax) * (B - T);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`Query latency versus repository size across ${pts.length} real repositories. Latency stays broadly flat — the median is ${medianMs} milliseconds — across a wide range of repository sizes.`} style={{ display: "block" }}>
      {[0, 0.25, 0.5, 0.75, 1].map((fr) => Math.round(yMax * fr)).map((t) => (
        <g key={t}>
          <line x1={L} x2={R} y1={y(t)} y2={y(t)} stroke="var(--grid)" />
          <text x={L - 8} y={y(t) + 3.5} textAnchor="end" className="mono" fontSize="10" fill="var(--faint)">{t}</text>
        </g>
      ))}
      {[[10, "10"], [1000, "1k"], [100000, "100k"], [1000000, "1M"]].map(([v, lb]) => (
        <text key={v} x={x(v)} y={B + 18} textAnchor="middle" className="mono" fontSize="10" fill="var(--faint)">{lb}</text>
      ))}
      <line x1={L} x2={R} y1={B} y2={B} stroke="var(--line-strong)" />
      <text x={(L + R) / 2} y={H - 4} textAnchor="middle" className="mono" fontSize="10" fill="var(--muted)" letterSpacing="0.1em">
        REPOSITORY SIZE — SYMBOLS · LOG SCALE →
      </text>
      <text x={12} y={(T + B) / 2} textAnchor="middle" className="mono" fontSize="10" fill="var(--muted)" letterSpacing="0.1em" transform={`rotate(-90 12 ${(T + B) / 2})`}>
        QUERY MS
      </text>

      <line x1={L} x2={R} y1={y(medianMs)} y2={y(medianMs)} stroke="var(--primary)" strokeDasharray="5 5" opacity="0.7" />
      <text x={R} y={y(medianMs) + 17} textAnchor="end" className="mono" fontSize="10" fill="var(--primary)" paintOrder="stroke" stroke="var(--surface)" strokeWidth="4">
        median {medianMs} ms
      </text>

      {pts.map((p) => (
        <circle key={p.lang} cx={x(p.symbols)} cy={y(p.perQueryMs)} r="4.5" fill="var(--primary)" opacity="0.65" stroke="var(--bg)" strokeWidth="1">
          <title>{`${langLabel(p.lang)} · ${p.repo} — ${num(p.symbols)} symbols · ${p.perQueryMs} ms/query`}</title>
        </circle>
      ))}
    </svg>
  );
}

function RealRepo({ data }) {
  const flagship = data.report.goFlagship;
  const las = data.report.latencyAtScale;
  const f = data.fresh;
  const xr = f.crossRepo;
  // Derived from the rows actually plotted, so the caption cannot outlive them.
  const syms = data.liveRepos.map((r) => r.symbols).filter((x) => x > 0);
  const minSym = Math.min(...syms), maxSym = Math.max(...syms);
  const sizeRange = Math.round(maxSym / minSym);
  const msList = data.liveRepos.map((r) => r.perQueryMs).filter((x) => x != null).sort((a, b) => a - b);
  const medianCliMs = msList.length ? Math.round(msList[Math.floor(msList.length / 2)] * 10) / 10 : null;
  return (
    <section id="real" data-testid="real" className="py-16" style={{ background: "var(--bg2)" }} aria-labelledby="real-title">
      <div className="shell">
        <SectionHeader id="real-title" kicker="06 · Production proof" title="Fixtures prove the ceiling. Real repositories prove it in production.">
          Independent ground truth an LSP server defines, latency that ignores repository size, and route-level
          intelligence across repositories — measured, not asserted.
        </SectionHeader>

        <div className="grid gap-4 lg:grid-cols-3">
          <div className="panel min-w-0 p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="kicker">Go flagship · {flagship.repo}{flagship.date ? ` · ${flagship.date}` : ""}{flagship.atlasRelease ? ` · Atlas ${flagship.atlasRelease}` : ""}</div>
              <EvidenceTag kind="LSP-truth" />
            </div>
            <p className="mt-2" style={{ fontSize: 12.5, lineHeight: 1.55, color: "var(--muted)" }}>
              Scored against {flagship.truth} — an authority neither tool can influence. Two real agent harnesses,
              {" "}{flagship.questions} caller questions, one code-intel tool each.
            </p>
            <FlagshipBars flagship={flagship} agent="claude" />
            <p className="mono mt-2" style={{ fontSize: 10.5, color: "var(--faint)" }}>
              claude harness shown. The codex harness scores {f1fmt(flagship.rows.find((r) => r.agent === "codex" && r.tool === "Atlas")?.f1)} with Atlas and
              {" "}{f1fmt(flagship.rows.find((r) => r.agent === "codex" && r.tool === "Graph tool")?.f1)} with the graph
              tool; its absolute token totals use a different tokenizer and are not plotted on this axis. Full run in §07.
            </p>
            <div className="mt-4">
              <FreshChip title={f.lspTruth.label}>re-run vs gopls on a second production Go service (2026-08-05): F1 {f.lspTruth.meanF1.toFixed(3)} over {f.lspTruth.symbols} symbols</FreshChip>
            </div>
          </div>

          <div className="panel min-w-0 p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="kicker">Latency at scale · {data.liveRepos.length} real repos</div>
              <EvidenceTag kind="perf-only" />
            </div>
            <p className="mt-2" style={{ fontSize: 12.5, lineHeight: 1.55, color: "var(--muted)" }}>
              A {num(sizeRange)}× spread in repository size, from {num(minSym)} symbols to {num(maxSym)}, and the
              per-query cost barely moves. Points are each repository's median CLI query, process spawn included.
            </p>
            <div className="mt-3">
              <LatencyScatter liveRepos={data.liveRepos} medianMs={medianCliMs} />
            </div>
          </div>

          <div className="panel min-w-0 p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="kicker">Cross-repo intelligence</div>
              <FreshChip>fresh run</FreshChip>
            </div>
            <p className="mt-2" style={{ fontSize: 12.5, lineHeight: 1.55, color: "var(--muted)" }}>
              {xr.note}. Atlas links HTTP routes a server exposes to the client code that calls them — so
              “what breaks if I change this endpoint?” has an answer across repository boundaries.
            </p>
            <dl className="mt-5 grid grid-cols-2 gap-4">
              <div>
                <dt className="kicker">producer routes</dt>
                <dd className="num mt-1" style={{ fontSize: 24, fontWeight: 600 }}>{num(xr.producerRoutes)}</dd>
              </div>
              <div>
                <dt className="kicker">consumer references</dt>
                <dd className="num mt-1" style={{ fontSize: 24, fontWeight: 600 }}>{num(xr.consumerRefs)}</dd>
              </div>
              <div>
                <dt className="kicker">linked dependencies</dt>
                <dd className="num mt-1" style={{ fontSize: 24, fontWeight: 600, color: "var(--primary)" }}>
                  {xr.queries.dependencies?.count ?? "—"}
                </dd>
              </div>
              <div>
                <dt className="kicker">query latency</dt>
                <dd className="num mt-1" style={{ fontSize: 24, fontWeight: 600 }}>
                  ~{Math.round(xr.queries.consumers?.latencyMs ?? 0)} ms
                </dd>
              </div>
            </dl>
            <div className="mono mt-5 flex flex-wrap gap-2" style={{ fontSize: 11 }}>
              {["route-contracts", "consumers", "dependencies", "cross-repo-impact"].map((c) => (
                <span key={c} className="chip">atlas {c}</span>
              ))}
            </div>
          </div>
        </div>

        <p className="mt-4" style={{ fontSize: 12.5, color: "var(--faint)" }}>
          Why latency holds: {las.why} Warm-serve `explain` on the 7-repo matrix lands between {las.warmServeMinMs} and {las.warmServeMaxMs} ms per repo; {las.definition}
        </p>
      </div>
    </section>
  );
}

/* ============= agents in the loop — harness token benchmark ============= */

const MODE_LABELS = { atlas: "Atlas", graphify: "Graph tool", baseline: "No tool (raw exploration)" };
const MODE_ORDER = { atlas: 0, graphify: 1, baseline: 2 };
const xfmt = (v) => (v === null || v === undefined || Number.isNaN(Number(v)) ? "—" : `${Number(v).toFixed(2)}×`);
const basename = (p) => String(p || "").split("/").pop();

function AgentPanel({ agentMeta, cells }) {
  const rows = cells
    .filter((c) => c.agent === agentMeta.id)
    .sort((a, b) => (MODE_ORDER[a.mode] ?? 9) - (MODE_ORDER[b.mode] ?? 9));
  const max = Math.max(...rows.map((r) => r.totalTokens || 0), 1);
  return (
    <div className="panel min-w-0 p-5" data-testid={`agent-panel-${agentMeta.id}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="kicker">{agentMeta.id} · {agentMeta.model || "default model"}</div>
          {agentMeta.harness && (
            <div className="mono mt-1" style={{ fontSize: 10.5, color: "var(--faint)" }}>{agentMeta.harness}</div>
          )}
        </div>
        <EvidenceTag kind="agent-harness" />
      </div>
      <p className="mt-2" style={{ fontSize: 12.5, lineHeight: 1.55, color: "var(--muted)" }}>
        Harness floor {num(agentMeta.calibrationTotal)} tok for a no-tool “OK” — the baseline every run pays before
        the first question. Bars are mean total tokens per answered question.
      </p>
      <div className="mt-4 flex flex-col gap-3">
        {rows.map((r) => {
          const isAtlas = r.mode === "atlas";
          const w = Math.max(((r.totalTokens || 0) / max) * 100, 2);
          return (
            <div key={r.mode} className="min-w-0">
              <div className="flex items-baseline justify-between gap-2">
                <span className="mono truncate" style={{ fontSize: 11.5, color: isAtlas ? "var(--primary)" : "var(--muted)" }}>
                  {MODE_LABELS[r.mode] || r.mode}
                </span>
                <span className="num" style={{ fontSize: 13, fontWeight: 700, color: isAtlas ? "var(--primary)" : "var(--text)" }}>
                  {num(r.totalTokens)} tok
                </span>
              </div>
              <div className="mt-1 h-2.5 w-full rounded" style={{ background: "var(--surface-raised)" }}>
                <div
                  className="h-full rounded"
                  style={{ width: `${w}%`, background: isAtlas ? "var(--primary)" : r.mode === "graphify" ? "var(--danger)" : "var(--not-comparable)", opacity: 0.85 }}
                />
              </div>
              <div className="mono mt-1 flex flex-wrap gap-x-4" style={{ fontSize: 10.5, color: "var(--faint)" }}>
                <span>F1 {r.f1 == null ? "—" : r.f1.toFixed(3)}</span>
                <span>{r.turns == null ? "—" : r.turns} turns</span>
                {agentMeta.marginalTokens?.[r.mode] != null && <span>{num(agentMeta.marginalTokens[r.mode])} above floor</span>}
                <span>{num(r.billedProxy)} billed-proxy tok</span>
                <span>{r.wallS == null ? "—" : r.wallS} s</span>
                <span>{r.ok}/{r.n} ok</span>
              </div>
            </div>
          );
        })}
      </div>
      <div className="mono mt-4 flex flex-wrap gap-2" style={{ fontSize: 11 }}>
        {Object.entries(agentMeta.vsAtlas || {}).map(([m, v]) => (
          v?.totalTokens ? (
            <span
              key={m}
              className="chip"
              style={{ borderColor: "var(--g2)", color: "var(--g2)" }}
              title={`billed-proxy ${xfmt(v.billedProxy)} · turns ${xfmt(v.turns)}`}
            >
              {MODE_LABELS[m] || m}: {xfmt(v.totalTokens)} Atlas tokens
            </span>
          ) : null
        ))}
      </div>
      {Object.values(agentMeta.vsAtlas || {}).some((v) => v?.marginal != null) && (
        <div className="mono mt-2 flex flex-wrap gap-2" style={{ fontSize: 11 }} data-testid={`agent-marginal-chips-${agentMeta.id}`}>
          {Object.entries(agentMeta.vsAtlas || {}).map(([m, v]) => (
            v?.marginal != null ? (
              <span key={m} className="chip" title="ratio of mean total tokens minus the harness floor">
                {MODE_LABELS[m] || m}: {xfmt(v.marginal)} above the floor
              </span>
            ) : null
          ))}
        </div>
      )}
    </div>
  );
}

const atlasTag = (row) => (row.atlasRelease ? `${row.atlasRelease}${row.atlasCommit ? ` · ${row.atlasCommit}` : ""}` : row.atlasVersion || "—");
const ratioPair = (v) => `${xfmt(v?.baseline)} / ${xfmt(v?.graphify)}`;

function AgentMarginal({ ab }) {
  const rows = ab.agents.filter((a) => a.marginalTokens);
  if (!rows.length) return null;
  return (
    <div className="panel mt-4 p-5" data-testid="agent-marginal">
      <div className="flex items-start justify-between gap-2">
        <div className="kicker">Marginal cost · tokens above each harness's floor · {ab.date}</div>
        <EvidenceTag kind="agent-harness" />
      </div>
      <p className="mt-2" style={{ fontSize: 12.5, lineHeight: 1.6, color: "var(--muted)" }}>{ab.marginalNote}</p>
      <div className="tablewrap mt-3">
        <table className="dtable" style={{ minWidth: 760 }}>
          <thead>
            <tr>
              <th>agent</th>
              <th>floor</th>
              <th>Atlas</th>
              <th>no tool</th>
              <th>graph tool</th>
              <th>marginal × (no tool / graph)</th>
              <th>total × (no tool / graph)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.id} data-testid="agent-marginal-row">
                <td className="mono" style={{ fontSize: 11.5 }}>{a.id}</td>
                <td className="num">{num(a.calibrationTotal)}</td>
                <td className="num" style={{ color: "var(--primary)", fontWeight: 700 }}>{num(a.marginalTokens.atlas)}</td>
                <td className="num">{num(a.marginalTokens.baseline)}</td>
                <td className="num">{num(a.marginalTokens.graphify)}</td>
                <td className="num" style={{ whiteSpace: "nowrap", color: "var(--g2)", fontWeight: 700 }}>{xfmt(a.vsAtlas.baseline?.marginal)} / {xfmt(a.vsAtlas.graphify?.marginal)}</td>
                <td className="num" style={{ whiteSpace: "nowrap", color: "var(--muted)" }}>{xfmt(a.vsAtlas.baseline?.totalTokens)} / {xfmt(a.vsAtlas.graphify?.totalTokens)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mono mt-2" style={{ fontSize: 11, color: "var(--faint)" }}>
        Mean tokens per question above the floor; ratios from the unrounded per-run means. The same view for the two earlier runs is in the run history below.
      </p>
    </div>
  );
}

function AgentHistory({ ab }) {
  const H = ab.history;
  if (!H || H.length < 2) return null;
  const agents = H[0].agents.map((a) => a.id);
  const per = (row, render, wrap = false) => agents.map((id) => {
    const a = row.agents.find((x) => x.id === id);
    return <div key={id} style={{ whiteSpace: wrap ? "normal" : "nowrap" }}><span style={{ color: "var(--faint)" }}>{id} </span>{a ? render(a) : "—"}</div>;
  });
  return (
    <div className="panel mt-4 p-5" data-testid="agent-history">
      <div className="kicker">Run history · this run and the {H.length - 1} before it</div>
      <p className="mt-2" style={{ fontSize: 12.5, lineHeight: 1.6, color: "var(--muted)" }}>
        Same repository, pinned commit and {ab.nQuestions} questions in every run. Each row names the Atlas build, harnesses and models it ran and
        each harness's floor; the floors moved between runs, which is why the marginal ratios sit beside the total ones.
      </p>
      <div className="tablewrap mt-3">
        <table className="dtable" style={{ minWidth: 900 }}>
          <thead>
            <tr>
              <th>run</th>
              <th>Atlas build</th>
              <th>harness · model</th>
              <th>floor</th>
              <th>Atlas F1</th>
              <th>total × (no tool / graph)</th>
              <th>marginal × (no tool / graph)</th>
            </tr>
          </thead>
          <tbody>
            {H.map((row) => (
              <tr key={row.date} data-testid="agent-history-row">
                <td className="mono" style={{ fontSize: 11.5, whiteSpace: "nowrap" }}>
                  {row.date}
                  {row.current && <div style={{ color: "var(--primary)" }}>current</div>}
                  <div>
                    <a className="link focusring" href={row.artifact} download title={basename(row.artifact)}>records ↓</a>
                  </div>
                </td>
                <td className="mono" style={{ fontSize: 11.5, maxWidth: 150, overflowWrap: "anywhere" }} title={row.atlasBuild || ""}>{atlasTag(row)}</td>
                <td className="mono" style={{ fontSize: 11.5 }}>{per(row, (a) => `${a.harness} · ${a.model}`, true)}</td>
                <td className="num">{per(row, (a) => num(a.calibrationTotal))}</td>
                <td className="num">{per(row, (a) => f1fmt(a.atlasF1))}</td>
                <td className="num">{per(row, (a) => ratioPair(a.vsAtlasTotalTokens))}</td>
                <td className="num" style={{ color: "var(--g2)", fontWeight: 700 }}>{per(row, (a) => ratioPair(a.vsAtlasMarginal))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="mt-3 flex flex-col gap-2" style={{ fontSize: 12, lineHeight: 1.55, color: "var(--muted)" }}>
        {H.map((row, i) => ({ row, prev: H[i + 1] })).slice(1).filter(({ row, prev }) => row.moved && prev).map(({ row, prev }) => (
          <li key={row.date}>
            <span className="mono" style={{ color: "var(--faint)" }}>{prev.date} → {row.date}:</span> {row.moved}
            {row.rescoreNote && <span style={{ color: "var(--faint)" }}> The {row.date} run: {row.rescoreNote}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

function RunYourself({ testId, intro, cmd, href, hrefLabel, children }) {
  return (
    <div className="panel mt-4 p-5" data-testid={testId}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="kicker">Run it from your machine</div>
          <p className="mt-2" style={{ fontSize: 12.5, lineHeight: 1.55, color: "var(--muted)" }}>{intro}</p>
        </div>
        <a className="focusring chip" href={href} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}>
          <ExternalLink className="h-3.5 w-3.5" aria-hidden /> {hrefLabel}
        </a>
      </div>
      <div className="codeblock mt-3 flex items-start justify-between gap-2 rounded-md p-3" style={{ background: "var(--surface-raised)" }}>
        <pre className="mono min-w-0 overflow-x-auto" style={{ fontSize: 12, lineHeight: 1.6 }}>{cmd}</pre>
        <CopyButton text={cmd.replace(/\\\n\s*/g, "")} />
      </div>
      {children}
    </div>
  );
}

function AgentBench({ data }) {
  const ab = data.agentBench;
  if (!ab) return null;
  const sup = ab.supersedes;
  return (
    <section id="agents" data-testid="agents" className="shell py-16" aria-labelledby="agents-title">
      <SectionHeader
        id="agents-title"
        kicker="07 · Agents in the loop"
        title="What a real agent actually spends"
        actions={<EvidenceTag kind="agent-harness" />}
      >
        Context-size benchmarks measure the tool's output. This measures the whole loop: Claude Code and OpenAI Codex
        run headless in a checkout of {ab.repo} (@{ab.commit7}), restricted to one code-intelligence CLI per run, and the
        harness's own token accounting is recorded — {ab.nQuestions} caller questions, ground truth {ab.truth}.
        Measured {ab.date} on {ab.atlasBinary || ab.atlasBuild || "Atlas"}.
      </SectionHeader>

      <div className="grid gap-4 lg:grid-cols-2" data-testid="agent-panels">
        {ab.agents.map((a) => (
          <AgentPanel key={a.id} agentMeta={a} cells={ab.cells} />
        ))}
      </div>

      <AgentMarginal ab={ab} />

      {sup && (
        <div className="panel mt-4 p-5" data-testid="agent-supersedes" style={{ borderStyle: "dashed" }}>
          <div className="kicker" style={{ color: "var(--warning)" }}>Replaces the {sup.date} run · what moved</div>
          <p className="mt-2" style={{ fontSize: 12.5, lineHeight: 1.6, color: "var(--muted)" }}>
            The table this page published before ran {sup.atlasBinary || sup.atlasBuild || "an earlier build"} with{" "}
            {ab.agents.map((a) => `${sup.harnesses?.[a.id] || a.id} / ${sup.models?.[a.id] || "default model"}`).join(" and ")}; it measured{" "}
            {ab.agents.map((a) => `${a.id} ${xfmt(sup.vsAtlasTotalTokens?.[a.id]?.baseline)} / ${xfmt(sup.vsAtlasTotalTokens?.[a.id]?.graphify)}`).join(", ")}{" "}
            (no tool / graph tool over Atlas, total tokens; {ab.agents.map((a) => `${a.id} ${xfmt(sup.vsAtlasMarginal?.[a.id]?.baseline)} / ${xfmt(sup.vsAtlasMarginal?.[a.id]?.graphify)}`).join(", ")} marginal).
            This run, with {ab.agents.map((a) => `${a.harness} / ${a.model}`).join(" and ")}, measures{" "}
            {ab.agents.map((a) => `${a.id} ${xfmt(a.vsAtlas.baseline?.totalTokens)} / ${xfmt(a.vsAtlas.graphify?.totalTokens)}`).join(", ")}{" "}
            ({ab.agents.map((a) => `${a.id} ${xfmt(a.vsAtlas.baseline?.marginal)} / ${xfmt(a.vsAtlas.graphify?.marginal)}`).join(", ")} marginal).
          </p>
          <p className="mt-2" style={{ fontSize: 12.5, lineHeight: 1.6, color: "var(--text)" }} data-testid="agent-moved">{sup.moved}</p>
          <p className="mono mt-2" style={{ fontSize: 11, color: "var(--faint)" }}>
            Superseded per-run records:{" "}
            <a className="link focusring" href={sup.artifact} download>{basename(sup.artifact)}</a>.
          </p>
        </div>
      )}

      <AgentHistory ab={ab} />

      <RunYourself
        testId="agent-run-yourself"
        intro={<>The whole suite ships in this repository under <span className="mono">agent-bench/</span> — pinned repo
          commit, frozen gopls question set, isolation flags baked in. Needs {ab.suiteNeeds}. Your absolute numbers
          will differ with models and dates; the mode-vs-mode gap is the reproducible part.</>}
        cmd={ab.suiteCmd}
        href="https://github.com/aziron-ai/atlas/tree/main/agent-bench"
        hrefLabel="agent-bench/"
      >
        <p className="mono mt-3" style={{ fontSize: 11, color: "var(--faint)" }}>
          {ab.caveat} {ab.billedProxyNote} {ab.ratioNote} {ab.emptyNote} {ab.rescoreNote} Graph tool: {ab.graphifyVersion}. Raw per-run records:{" "}
          <a className="link focusring" href={ab.artifact} download>{basename(ab.artifact)}</a>.
        </p>
      </RunYourself>
    </section>
  );
}

/* ============ eight languages — the same harness, per language ========== */

function F1Triple({ cells, agent }) {
  const c = (m) => cells.find((x) => x.agent === agent && x.mode === m);
  return (
    <span className="num" style={{ whiteSpace: "nowrap" }}>
      <span style={{ color: "var(--primary)", fontWeight: 700 }}>{f1fmt(c("atlas")?.f1)}</span>
      <span style={{ color: "var(--faint)" }}> · </span>
      <span style={{ color: "var(--muted)" }}>{f1fmt(c("baseline")?.f1)}</span>
      <span style={{ color: "var(--faint)" }}> · </span>
      <span style={{ color: "var(--muted)" }}>{f1fmt(c("graphify")?.f1)}</span>
    </span>
  );
}

function AgentLanguages({ data }) {
  const L = data.agentBenchLanguages;
  if (!L) return null;
  const agents = L.agents.map((a) => a.id);
  return (
    <section id="agent-languages" data-testid="agent-languages" className="py-16" style={{ background: "var(--bg2)" }} aria-labelledby="agent-languages-title">
      <div className="shell">
        <SectionHeader
          id="agent-languages-title"
          kicker="08 · Eight languages"
          title={`The same harness in ${L.languages.length} languages: Atlas beats both comparators in ${L.verdict.pass} of ${L.verdict.total} cells`}
          actions={<EvidenceTag kind="LSP-truth" />}
        >
          {L.what} Measured {L.date}.
        </SectionHeader>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="panel p-5" data-testid="agent-languages-verdict">
            <div className="num" style={{ fontSize: 30, fontWeight: 700, color: "var(--primary)" }}>{L.verdict.pass}/{L.verdict.total}</div>
            <div className="kicker mt-2">agent × language cells won</div>
            <p className="mt-2" style={{ fontSize: 12, lineHeight: 1.5, color: "var(--muted)" }}>{L.verdictRule}</p>
          </div>
          <div className="panel p-5">
            <div className="num" style={{ fontSize: 30, fontWeight: 700 }}>{num(L.okRuns)}/{num(L.totalRuns)}</div>
            <div className="kicker mt-2">agent runs answered</div>
            <p className="mt-2" style={{ fontSize: 12, lineHeight: 1.5, color: "var(--muted)" }}>
              {L.languages.length} languages × {L.nQuestionsPerLanguage} questions × {agents.length} agents × {L.modes.length} modes.
              A run that names no function is scored F1 0, not dropped.
            </p>
          </div>
          <div className="panel p-5">
            <div className="kicker">agents · graph tool</div>
            <ul className="mono mt-2 flex flex-col gap-1" style={{ fontSize: 11.5, color: "var(--muted)" }}>
              {L.agents.map((a) => <li key={a.id}>{a.id}: {a.model} · {a.harness}</li>)}
              <li>graph tool: {L.graphifyVersion}</li>
            </ul>
          </div>
        </div>

        <p className="mono mt-5" style={{ fontSize: 11, color: "var(--muted)" }}>
          F1 columns: <span style={{ color: "var(--primary)" }}>Atlas</span> · no tool · graph tool, mean over {L.nQuestionsPerLanguage} questions.
          {" "}× tokens: no tool · graph tool mean total tokens over Atlas's.
        </p>
        <div className="tablewrap mt-2">
          <table className="dtable" data-testid="agent-languages-table" style={{ minWidth: 940 }}>
            <thead>
              <tr>
                <th>language</th>
                <th>repository · truth</th>
                {agents.map((a) => <th key={`${a}-f1`}>{a} F1</th>)}
                {agents.map((a) => <th key={`${a}-x`}>{a} × tokens</th>)}
                <th>verdict</th>
              </tr>
            </thead>
            <tbody>
              {L.languages.map((l) => (
                <tr key={l.lang} data-testid="agent-languages-row">
                  <td style={{ fontWeight: 600 }}>{l.label}</td>
                  <td className="mono" style={{ fontSize: 11.5 }}>
                    <div style={{ whiteSpace: "nowrap" }}>
                      <a className="link focusring" href={`${l.repoUrl}/tree/${l.commit}`} target="_blank" rel="noreferrer">{l.repo}</a>
                      <span style={{ color: "var(--faint)" }}> @{l.commit7}</span>
                    </div>
                    <div style={{ color: "var(--faint)" }}>{l.truthTool}</div>
                  </td>
                  {agents.map((a) => <td key={`${a}-f1`}><F1Triple cells={l.cells} agent={a} /></td>)}
                  {agents.map((a) => (
                    <td key={`${a}-x`} className="num" style={{ whiteSpace: "nowrap", color: "var(--g2)" }}>
                      {xfmt(l.vsAtlas[a]?.baseline?.totalTokens)} · {xfmt(l.vsAtlas[a]?.graphify?.totalTokens)}
                    </td>
                  ))}
                  <td className="mono" style={{ fontSize: 11.5, whiteSpace: "nowrap" }}>
                    {agents.map((a) => (
                      <div key={a} style={{ color: l.verdict[a]?.pass ? "var(--primary)" : "var(--danger)" }}>
                        {a} {l.verdict[a]?.pass ? "✓ wins" : "✗"}
                      </div>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mono mt-2" style={{ fontSize: 11, color: "var(--faint)" }}>
          {L.ratioNote} {L.billedNote} {L.caveat}
        </p>

        <details className="panel mt-4 p-5" data-testid="agent-languages-provenance">
          <summary className="kicker" style={{ cursor: "pointer" }}>Per-language provenance — builds, re-runs, re-scores, raw records</summary>
          <p className="mt-3" style={{ fontSize: 12.5, lineHeight: 1.6, color: "var(--muted)" }}>{L.atlasBuildNote}</p>
          <ul className="mt-3 flex flex-col gap-3" style={{ fontSize: 12.5, lineHeight: 1.55, color: "var(--muted)" }}>
            {L.languages.map((l) => (
              <li key={l.lang} className="hairline pt-3">
                <div style={{ color: "var(--text)", fontWeight: 600 }}>
                  {l.label} — {l.repo} @{l.commit7}
                </div>
                <div className="mono" style={{ fontSize: 11, color: "var(--faint)" }}>
                  truth: {l.truth} · harness floors: {Object.entries(l.calibration).map(([a, v]) => `${a} ${num(v)}`).join(", ")} tok
                </div>
                <div className="mono" style={{ fontSize: 11, color: "var(--faint)" }}>
                  Atlas: {l.atlasBuilds.map((b) => `${b.build} (${b.cells} cells)`).join("; ")}
                </div>
                {l.notes.map((n, i) => <div key={i} className="mt-1">{n}</div>)}
                <div className="mono mt-1" style={{ fontSize: 11 }}>
                  <a className="link focusring" href={l.artifact} download>{basename(l.artifact)}</a>
                  {" · "}
                  <a className="link focusring" href={l.qaSet} download>{basename(l.qaSet)}</a>
                </div>
              </li>
            ))}
          </ul>
        </details>

        <RunYourself
          testId="agent-languages-run-yourself"
          intro={<>Every language's frozen question set ships beside the logrus one in <span className="mono">agent-bench/</span>;
            the harness clones the pinned commit named inside it. Replace <span className="mono">&lt;lang&gt;</span> with{" "}
            {L.languages.map((l) => (l.lang === "go" ? "logrus" : l.lang)).join(", ")}.</>}
          cmd={L.suiteCmd}
          href="https://github.com/aziron-ai/atlas/tree/main/agent-bench"
          hrefLabel="agent-bench/"
        />
      </div>
    </section>
  );
}

/* ========== the tool alone — callers F1 against LSP truth =============== */

function LspTruthSection({ data }) {
  const T = data.lspTruthLanguages;
  if (!T) return null;
  const old = data.fresh?.lspTruth;
  return (
    <section id="lsp-truth" data-testid="lsp-truth" className="shell py-16" aria-labelledby="lsp-truth-title">
      <SectionHeader
        id="lsp-truth-title"
        kicker="09 · The tool alone"
        title="No agent, no model: atlas callers against each language's own server"
        actions={<EvidenceTag kind="LSP-truth" />}
      >
        {T.what.replace(/`/g, "")} Measured {T.date}.
      </SectionHeader>
      <div className="tablewrap">
        <table className="dtable" data-testid="lsp-truth-table" style={{ minWidth: 820 }}>
          <thead>
            <tr>
              <th>language</th>
              <th>repository</th>
              <th>truth</th>
              <th>questions</th>
              <th>mean callers F1</th>
              <th>perfect</th>
              <th>weakest questions</th>
            </tr>
          </thead>
          <tbody>
            {T.languages.map((l) => (
              <tr key={l.lang} data-testid="lsp-truth-row">
                <td style={{ fontWeight: 600 }}>{l.label}</td>
                <td className="mono" style={{ fontSize: 11.5 }}>{l.repo} <span style={{ color: "var(--faint)" }}>@{l.commit7}</span></td>
                <td className="mono" style={{ fontSize: 11.5, color: "var(--muted)" }}>{l.truthTool}</td>
                <td className="num">{l.n}</td>
                <td>
                  <div className="flex items-center gap-2">
                    <span className="num" style={{ fontWeight: 700, color: "var(--primary)", minWidth: 44 }}>{f1fmt(l.meanF1)}</span>
                    <div className="h-2 flex-1 rounded" style={{ background: "var(--surface-raised)", minWidth: 60 }}>
                      <div className="h-full rounded" style={{ width: `${Math.max(l.meanF1 * 100, 2)}%`, background: "var(--primary)", opacity: 0.8 }} />
                    </div>
                  </div>
                </td>
                <td className="num">{l.perfect}/{l.n}</td>
                <td className="mono" style={{ fontSize: 11, color: "var(--muted)" }}>
                  {l.weakest.length ? l.weakest.map((w) => `${w.symbol} ${w.f1.toFixed(2)}`).join(" · ") : "none below 0.95"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mono mt-2" style={{ fontSize: 11, color: "var(--faint)" }}>
        {T.scoring} {T.buildNote} Per-question counts and the scorer's verbatim output:{" "}
        <a className="link focusring" href={T.artifact} download>{basename(T.artifact)}</a>.
      </p>
      {old && (
        <p className="mt-3" style={{ fontSize: 12.5, lineHeight: 1.55, color: "var(--muted)" }}>
          Older and smaller, kept on this page with their dates: {old.label || "the Linux corroboration leg"}, F1{" "}
          {f1fmt(old.meanF1)} over {old.symbols} symbols{data.fresh.perLanguageLabel ? <>; and the {data.fresh.perLanguageLabel.split(";")[0]}</> : null}.
        </p>
      )}
    </section>
  );
}

/* ============ retrieval relevance — natural-language questions ========== */

const SURFACE_LABELS = {
  search: "search",
  search_exact: "search · bare name (control)",
  context: "context",
  code_query: "code_query (MCP)",
};
const CLASS_LABELS = { definition: "where is E defined?", callers: "what calls E?", error_handling: "E error handling" };

function RelevanceSection({ data }) {
  const R = data.relevance;
  if (!R) return null;
  const cls = Object.keys(R.pooled);
  return (
    <section id="relevance" data-testid="relevance" className="py-16" style={{ background: "var(--bg2)" }} aria-labelledby="relevance-title">
      <div className="shell">
        <SectionHeader
          id="relevance-title"
          kicker="10 · Retrieval relevance"
          title="Asked in plain language: where retrieval holds, and where it does not yet"
          actions={<EvidenceTag kind="LSP-truth">LSP + hand-labelled</EvidenceTag>}
        >
          {R.what} Built for <a className="link focusring" href={R.ticketUrl} target="_blank" rel="noreferrer">{R.ticket}</a>; measured {R.date}.
        </SectionHeader>

        <div className="tablewrap">
          <table className="dtable" data-testid="relevance-corpora" style={{ minWidth: 820 }}>
            <thead>
              <tr><th>corpus</th><th>sources (pinned)</th><th>tree</th><th>files · symbols</th><th>definition · callers · error · adversarial</th></tr>
            </thead>
            <tbody>
              {R.corpora.map((c) => (
                <tr key={c.id}>
                  <td className="mono" style={{ fontWeight: 600 }}>{c.id}</td>
                  <td className="mono" style={{ fontSize: 11.5 }}>
                    {c.sources.map((s) => <div key={s.slug}>{s.slug} @{s.commit7}{s.prefix ? ` → ${s.prefix}/` : ""}</div>)}
                  </td>
                  <td className="mono" style={{ fontSize: 11.5, color: "var(--muted)" }}>{String(c.tree).slice(0, 12)}</td>
                  <td className="num">{num(c.files)} · {num(c.symbols)}</td>
                  <td className="num">{c.labels.definition} · {c.labels.callers} · {c.labels.error_handling} · {c.labels.adversarial} = {c.labels.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mono mt-2" style={{ fontSize: 11, color: "var(--faint)" }}>
          {R.labelTotals.total} queries. Definition and caller labels are mechanical, taken from the same LSP-truth QA sets as
          the agent benchmark; error-handling labels are {R.labelSources.error_handling.replace(/^hand-labelled/, "hand-labelled")}; adversarial
          questions are {R.labelSources.adversarial.replace(/^hand-written /, "hand-written ")}. {R.outOfScope}
        </p>

        <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)] lg:items-start">
          <div className="min-w-0">
            <div className="tablewrap">
              <table className="dtable" data-testid="relevance-pooled" style={{ minWidth: 700 }}>
                <thead>
                  <tr><th>question</th><th>surface</th><th>n</th><th>P@1</th><th>MRR</th><th>R@10</th><th>entity first</th><th>query-word top-1</th></tr>
                </thead>
                <tbody>
                  {cls.flatMap((c) => R.pooled[c].map((row, i) => (
                    <tr key={`${c}-${row.surface}`} data-testid="relevance-pooled-row">
                      <td className="mono" style={{ fontSize: 11.5, color: i ? "var(--faint)" : "var(--text)" }}>{i ? "" : CLASS_LABELS[c] || c}</td>
                      <td className="mono" style={{ fontSize: 11.5, color: row.surface === "search_exact" ? "var(--muted)" : "var(--text)" }}>{SURFACE_LABELS[row.surface] || row.surface}</td>
                      <td className="num">{row.n}</td>
                      <td className="num">{f1fmt(row.p1)}</td>
                      <td className="num" style={{ color: "var(--primary)", fontWeight: 600 }}>{f1fmt(row.mrr)}</td>
                      <td className="num">{f1fmt(row.r10)}</td>
                      <td className="num">{f1fmt(row.entityFirst)}</td>
                      <td className="num" style={{ color: row.queryWordTop1 > 0.1 ? "var(--danger)" : "var(--muted)" }}>{f1fmt(row.queryWordTop1)}</td>
                    </tr>
                  )))}
                </tbody>
              </table>
            </div>
            <p className="mono mt-2" style={{ fontSize: 11, color: "var(--faint)" }}>
              Pooled over the three corpora, top 10. MRR and R@10 count only relevant labels; P@k also credits acceptable
              ones. Entity first = the rank-1 result names the entity. Query-word top-1 = a miss that matches only the
              question's phrasing (“where”, “is”, “calls”) ranked first.
            </p>

            <div className="tablewrap mt-4">
              <table className="dtable" data-testid="relevance-adversarial" style={{ minWidth: 560 }}>
                <thead>
                  <tr><th>adversarial (generic / stopword)</th><th>n</th><th>refused</th><th>grounded</th><th>safe</th><th>confident noise</th></tr>
                </thead>
                <tbody>
                  {R.adversarial.map((a) => (
                    <tr key={a.surface}>
                      <td className="mono" style={{ fontSize: 11.5 }}>{SURFACE_LABELS[a.surface] || a.surface}</td>
                      <td className="num">{a.n}</td>
                      <td className="num">{f1fmt(a.refused)}</td>
                      <td className="num">{f1fmt(a.grounded)}</td>
                      <td className="num" style={{ color: "var(--primary)", fontWeight: 600 }}>{f1fmt(a.safe)}</td>
                      <td className="num" style={{ color: a.noise > 0.5 ? "var(--danger)" : "var(--muted)" }}>{f1fmt(a.noise)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mono mt-2" style={{ fontSize: 11, color: "var(--faint)" }}>
              Safe = refused, or grounded in the corpus's own error machinery. A generic question answered with a
              confident list of unrelated symbols is noise.
            </p>
          </div>

          <div className="flex min-w-0 flex-col gap-4">
            <div className="panel p-5" data-testid="relevance-gate">
              <div className="kicker">Regression gate</div>
              <div className="num mt-2" style={{ fontSize: 30, fontWeight: 700, color: R.gate.status === "pass" ? "var(--primary)" : "var(--danger)" }}>
                {R.gate.thresholds - R.gate.failures}/{R.gate.thresholds}
              </div>
              <div className="mono" style={{ fontSize: 11, color: "var(--faint)" }}>frozen thresholds hold · {R.gate.status}</div>
              <p className="mt-3" style={{ fontSize: 12.5, lineHeight: 1.55, color: "var(--muted)" }}>Each {R.gate.rule}</p>
              {R.gate.driftNote && <p className="mt-2" style={{ fontSize: 12.5, lineHeight: 1.55, color: "var(--muted)" }}>{R.gate.driftNote}</p>}
              <p className="mt-2" style={{ fontSize: 12.5, lineHeight: 1.55, color: "var(--muted)" }}>{R.gate.catches}</p>
            </div>
            {R.holdsUp && (
              <div className="panel p-5">
                <div className="kicker">What holds up</div>
                <p className="mt-2" style={{ fontSize: 12.5, lineHeight: 1.55, color: "var(--muted)" }}>{R.holdsUp.replace(/`/g, "")}</p>
              </div>
            )}
          </div>
        </div>

        <div className="panel mt-6 p-5" data-testid="relevance-findings">
          <div className="kicker">Ten findings, each a published follow-up</div>
          <ol className="mt-3 flex flex-col gap-2.5" style={{ fontSize: 13, lineHeight: 1.55 }}>
            {R.findings.map((f) => (
              <li key={f.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="mono" style={{ color: "var(--faint)", minWidth: 28 }}>{f.id}</span>
                <span className="min-w-0 flex-1" style={{ color: "var(--text)" }}>{f.title}</span>
                <span className="chip" style={/^FIXED/.test(f.status) ? { borderColor: "var(--primary)", color: "var(--primary)" } : { borderColor: "var(--warning)", color: "var(--warning)" }}>
                  {/^FIXED/.test(f.status) ? "fixed" : "open"}
                </span>
              </li>
            ))}
          </ol>
          <p className="mono mt-3" style={{ fontSize: 11, color: "var(--faint)" }}>
            The repro, likely cause and proposed acceptance for each finding are in{" "}
            <a className="link focusring" href="https://github.com/aziron-ai/atlas/blob/main/relevance-bench/RESULTS.md" target="_blank" rel="noreferrer">relevance-bench/RESULTS.md</a>.
            {" "}Caveats: {R.caveats.map((c) => c.replace(/\s*See README\.md\.$/, "")).join(" ")}
          </p>
        </div>

        <RunYourself
          testId="relevance-run-yourself"
          intro={<>The harness ships in <span className="mono">relevance-bench/</span>: frozen corpora pinned by tree SHA, frozen
            labels, the scorer and the gate. Needs {R.runNeeds}.</>}
          cmd={R.runCmd}
          href="https://github.com/aziron-ai/atlas/tree/main/relevance-bench"
          hrefLabel="relevance-bench/"
        >
          <p className="mono mt-3" style={{ fontSize: 11, color: "var(--faint)" }}>
            {R.buildNote} Measured {R.measuredAt} on {R.platform} in {R.seconds} s. Per-query rows, aggregates and every gate verdict:{" "}
            <a className="link focusring" href={R.artifact} download>{basename(R.artifact)}</a>.
          </p>
        </RunYourself>
      </div>
    </section>
  );
}

/* ========================= graph explorer =============================== */

const GXP_CHIPS = [
  ["callers useState", "callers useState"],
  ["impact error", "impact error"],
  ["search hydrate", "search hydrate"],
  ["symbol beginWork", "symbol beginWork"],
];

function GraphWithPrompt() {
  const [data, setData] = useState(null);
  const [hl, setHl] = useState(null);
  const [input, setInput] = useState("");
  const [last, setLast] = useState(null); // {kind, text}
  const [sugIdx, setSugIdx] = useState(0);
  const [sugHidden, setSugHidden] = useState(false);
  const inputRef = useRef(null);
  useEffect(() => {
    let alive = true;
    getGraphData().then((d) => { if (alive) setData(d); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  const eng = useMemo(() => (data ? buildEngine(data) : null), [data]);

  const summarize = (r) => {
    if (r.kind === "error") return { kind: "error", text: r.msg + (r.suggest && r.suggest.length ? ` — did you mean ${r.suggest[0]}?` : "") };
    if (r.kind === "callers" || r.kind === "callees") return { kind: r.kind, text: `${r.kind} ${r.name} · ${r.total} lit on the graph` };
    if (r.kind === "impact") return { kind: "impact", text: `impact ${r.name} · ${r.affected} affected · ${r.hops} hops` };
    if (r.kind === "search") return { kind: "search", text: `search ${r.term} · ${r.total} hits${r.total > 40 ? " · top 40 lit" : ""}` };
    if (r.kind === "symbol") return { kind: "symbol", text: `${r.node.name} · ${r.node.kind} · callers ${r.callers} · callees ${r.callees} · ${r.node.cite}` };
    return { kind: "help", text: "commands: callers · callees · impact · search · symbol — e.g. impact error" };
  };

  const run = (raw) => {
    if (!eng) return;
    const line = raw.trim();
    if (!line) return;
    const r = eng.run(line);
    setLast(summarize(r));
    setHl(r.highlight && r.highlight.length ? [...new Set(r.highlight)] : null);
  };

  // ---- same completion rules as the Try-now console ----
  const GP_ARG = ["callers", "callees", "impact", "symbol", "search"];
  const GP_CMDS = [...GP_ARG, "help"];
  const sugs = useMemo(() => {
    if (!eng) return [];
    if (/^\s*a(t(l(a(s)?)?)?)?$/i.test(input) && input.trim() !== "" && !/^\s*atlas$/i.test(input)) return [{ v: "atlas", t: "bin" }];
    if (/^\s*atlas\s*$/i.test(input)) return GP_CMDS.map((c) => ({ v: c, t: "cmd" }));
    const raw = input.replace(/^(atlas\s+)+/i, "");
    const parts = raw.split(/\s+/);
    const trailing = /\s$/.test(raw);
    if (parts.length <= 1 && !trailing) {
      const t = (parts[0] || "").toLowerCase();
      if (!t) return [];
      return GP_CMDS.filter((c) => c.startsWith(t) && c !== t).map((c) => ({ v: c, t: "cmd" }));
    }
    const cmd = (parts[0] || "").toLowerCase();
    if (!GP_ARG.includes(cmd)) return [];
    const arg = trailing ? "" : (parts[parts.length - 1] || "");
    const al = arg.toLowerCase();
    const out = [];
    for (const n of eng.names) {
      if (n.toLowerCase().startsWith(al) && n !== arg) { out.push({ v: n, t: "sym" }); if (out.length >= 6) break; }
    }
    return out;
  }, [input, eng]);
  useEffect(() => { setSugIdx(0); setSugHidden(false); }, [input]);

  const acceptSug = (pick) => {
    const chosen = pick || sugs[sugIdx];
    if (!chosen) return;
    const hadAtlas = /^\s*atlas\b/i.test(input);
    const raw = input.replace(/^(atlas\s+)+/i, "");
    const parts = raw.split(/\s+/);
    const trailing = /\s$/.test(raw);
    const pre = hadAtlas || chosen.t === "bin" ? "atlas " : "";
    let next;
    if (chosen.t === "bin") next = "atlas ";
    else if (chosen.t === "cmd") next = `${pre}${chosen.v} `;
    else if (trailing) next = `${pre}${raw}${chosen.v}`;
    else next = `${pre}${[...parts.slice(0, -1), chosen.v].join(" ")}`;
    setInput(next);
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (el) { el.focus({ preventScroll: true }); el.setSelectionRange(next.length, next.length); }
    });
  };

  const ghost = useMemo(() => {
    const cur = sugHidden ? null : sugs[sugIdx];
    if (!cur) return "";
    const raw = input.replace(/^(atlas\s+)+/i, "");
    if (/\s$/.test(raw)) return "";
    const parts = raw.split(/\s+/);
    const tok = parts[parts.length - 1] || "";
    if (!tok) return "";
    return cur.v.toLowerCase().startsWith(tok.toLowerCase()) ? cur.v.slice(tok.length) : "";
  }, [sugs, sugIdx, input, sugHidden]);

  const onKey = (e) => {
    if (e.key === "Tab" || (e.key === "ArrowRight" && ghost && e.target.selectionStart === input.length)) {
      if (sugs.length && !sugHidden) { e.preventDefault(); acceptSug(); return; }
    }
    if (e.key === "Enter") {
      const rawIn = input.replace(/^(atlas\s+)+/i, "");
      const lastTok = /\s$/.test(rawIn) ? "" : (rawIn.trim().split(/\s+/).pop() || "").toLowerCase();
      const exact = lastTok && eng && eng.nameSet.has(lastTok);
      if (sugs.length && !sugHidden && !exact) { e.preventDefault(); acceptSug(); return; }
      run(input);
    } else if (e.key === "Escape" && sugs.length && !sugHidden) { setSugHidden(true); }
    else if (e.key === "ArrowUp" && sugs.length > 1) { e.preventDefault(); setSugIdx((i) => (i - 1 + sugs.length) % sugs.length); }
    else if (e.key === "ArrowDown" && sugs.length > 1) { e.preventDefault(); setSugIdx((i) => (i + 1) % sugs.length); }
  };

  const footer = (
    <div className="gxp">
      <div className="gxp-row">
        {sugs.length > 0 && !sugHidden && (
          <div className="gxp-sugs" role="listbox" aria-label="Completions">
            {sugs.map((sg, i) => (
              <button key={sg.v + sg.t} type="button" role="option" aria-selected={i === sugIdx}
                className={`gxp-sug${i === sugIdx ? " on" : ""}`}
                onMouseEnter={() => setSugIdx(i)} onClick={() => acceptSug(sg)}>
                <span className="gxp-sug-t">{sg.t === "sym" ? "ƒ" : "❯"}</span> {sg.v}
              </button>
            ))}
            <span className="gxp-sug-hint">tab to complete</span>
          </div>
        )}
        <span className="gxp-ps1">atlas ❯</span>
        <span className="gxp-inwrap">
          <span className="gxp-ghost" aria-hidden="true"><i>{input}</i>{ghost}</span>
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKey}
            placeholder="callers useState · impact error — tab completes"
            aria-label="Graph query"
            autoComplete="off"
            spellCheck={false}
          />
        </span>
        {GXP_CHIPS.map(([label, cmd]) => (
          <button key={cmd} type="button" className="gxp-chip" onClick={() => { setInput(cmd); run(cmd); }}>{label}</button>
        ))}
      </div>
      {last && <div className={`gxp-out gxp-${last.kind}`}>{last.kind === "error" ? "✗" : "❯"} {last.text}</div>}
    </div>
  );

  return (
    <GraphExplorer
      className="atlas-graph-full"
      dataOverride={data}
      highlightIds={hl}
      onInspect={(n) => { setInput(`symbol ${n.name}`); run(`symbol ${n.name}`); }}
      footer={footer}
    />
  );
}

function GraphSection() {
  return (
    <section id="graph" data-testid="graph" className="shell py-16" aria-labelledby="graph-title">
      <SectionHeader id="graph-title" kicker="11 · The map Atlas builds" title="Query the graph — live, in your browser">
        A real Atlas terminal running client-side over a pre-indexed slice of
        <span className="mono"> facebook/react</span> (280 symbols · 675 call edges). Type a command, click a suggestion,
        or click a node — every answer is genuinely computed and cited to file:line.
      </SectionHeader>
      <div className="gx-frame">
        <LazyMount height={620}>
          <GraphWithPrompt />
        </LazyMount>
      </div>
    </section>
  );
}

/* ==================== evidence, limits & provenance ===================== */

function EvidenceSection({ data }) {
  const r = data.report;
  const f = data.fresh;
  const tiers = { report: "report", fresh: "fresh run", derived: "derived", carried: "carried" };
  return (
    <section id="evidence" data-testid="evidence" className="shell py-16" aria-labelledby="evidence-title">
      <SectionHeader id="evidence-title" kicker="12 · Evidence & limits" title="Graded evidence, disclosed limits, downloadable data">
        No result mixes a favorable subset with an all-language headline without saying so. These are the rules the
        numbers on this page play by — and the places Atlas is not yet proven.
      </SectionHeader>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="panel p-5">
            <div className="kicker mb-4">Evidence classes</div>
            <div className="flex flex-col gap-3">
              {r.method.evidenceClasses.map((e) => (
                <div key={e.id} className="flex items-start gap-3">
                  <EvidenceTag kind={e.id} />
                  <p style={{ fontSize: 13, lineHeight: 1.5, color: "var(--muted)" }}>{e.desc}</p>
                </div>
              ))}
            </div>
            <div className="hairline mt-4 pt-4">
              <div className="kicker mb-3" style={{ color: "var(--warning)" }}>Cross-model agreement — withdrawn</div>
              <p style={{ fontSize: 12.5, lineHeight: 1.55, color: "var(--muted)" }}>{r.crossModel.note}</p>
              <p className="mono mt-2" style={{ fontSize: 11, color: "var(--faint)" }}>
                scored this refresh: {r.crossModel.ranThisRefresh}
              </p>
            </div>
          </div>

          <div className="panel p-5" style={{ borderColor: "var(--danger)", borderStyle: "dashed" }}>
            <div className="kicker mb-3" style={{ color: "var(--danger)" }}>Retracted — what this page used to say</div>
            <div className="tablewrap">
              <table className="dtable dtable-compact" style={{ minWidth: 0 }}>
                <thead>
                  <tr><th>retired claim</th><th>replaced by</th><th>why</th></tr>
                </thead>
                <tbody>
                  {r.scorecard.retired.map((row) => (
                    <tr key={row.claim}>
                      <td style={{ fontSize: 12.5, textDecoration: "line-through", color: "var(--faint)" }}>{row.claim}</td>
                      <td style={{ fontSize: 12.5, color: "var(--text)" }}>{row.replacedBy}</td>
                      <td style={{ fontSize: 12, color: "var(--muted)" }}>{row.why}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3" style={{ fontSize: 12.5, lineHeight: 1.55, color: "var(--muted)" }}>{r.supersedes}</p>
          </div>

          <div className="panel p-5" style={{ borderColor: "var(--warning)", borderStyle: "dashed" }}>
            <div className="kicker mb-3" style={{ color: "var(--warning)" }}>Carried, not re-measured</div>
            <ul className="flex flex-col gap-2.5" style={{ fontSize: 13, lineHeight: 1.6, color: "var(--muted)" }}>
              <li className="flex gap-2.5"><span aria-hidden style={{ color: "var(--warning)" }}>—</span>
                <span><span className="mono" style={{ color: "var(--text)" }}>CALLERS_F1_BEFORE</span> — {f.saturation.pairing}</span></li>
              <li className="flex gap-2.5"><span aria-hidden style={{ color: "var(--warning)" }}>—</span>
                <span><span className="mono" style={{ color: "var(--text)" }}>Linux graph-tool latency</span> — {f.latency.unrebuildable}</span></li>
              <li className="flex gap-2.5"><span aria-hidden style={{ color: "var(--warning)" }}>—</span>
                <span><span className="mono" style={{ color: "var(--text)" }}>tool-landscape index times</span> — {r.fieldCaveat}</span></li>
              <li className="flex gap-2.5"><span aria-hidden style={{ color: "var(--warning)" }}>—</span>
                <span><span className="mono" style={{ color: "var(--text)" }}>maturity ladder rows</span> — 9 of the 20 languages in the promotion matrix carry <span className="mono">carried: true</span> from the July base and make no claim at this commit.</span></li>
              <li className="flex gap-2.5"><span aria-hidden style={{ color: "var(--warning)" }}>—</span>
                <span><span className="mono" style={{ color: "var(--text)" }}>live-repo serve column</span> — {data.liveSummary.serveNote}</span></li>
            </ul>
          </div>

          <div className="panel p-5" style={{ borderColor: "var(--warning)", borderStyle: "dashed" }}>
            <div className="kicker mb-3" style={{ color: "var(--warning)" }}>Stated plainly — known limits</div>
            <ul className="flex flex-col gap-2.5" style={{ fontSize: 13, lineHeight: 1.6, color: "var(--muted)" }}>
              {r.limits.map((l, i) => (
                <li key={i} className="flex gap-2.5">
                  <span aria-hidden style={{ color: "var(--warning)" }}>—</span>
                  <span>{l}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <div className="panel p-5" data-testid="artifact-drawer">
            <div className="mb-1 flex items-center justify-between gap-3">
              <div className="kicker">The evidence drawer</div>
              <a href="data/site-data.json" download data-testid="download-link" className="btn btn-ghost focusring" style={{ minHeight: 34, padding: "0 12px", fontSize: 13, textDecoration: "none" }}>
                <Download className="h-3.5 w-3.5" aria-hidden /> site-data.json
              </a>
            </div>
            <p className="mb-4" style={{ fontSize: 12.5, color: "var(--muted)" }}>
              Every number on this page traces to one of these committed artifacts.
            </p>
            <ul className="flex flex-col" role="list">
              {data.artifacts.map((a) => (
                <li key={a.path} className="flex items-center justify-between gap-3 py-2" style={{ borderTop: "1px solid var(--line)" }}>
                  <div className="min-w-0">
                    <a className="mono focusring link block truncate" href={a.path} download data-source-artifact data-testid="download-link" style={{ fontSize: 12.5, textDecoration: "none" }}>
                      {a.name}
                    </a>
                    <div className="truncate" style={{ fontSize: 11.5, color: "var(--faint)" }}>{a.note}</div>
                  </div>
                  <span className="chip shrink-0" style={a.tier === "fresh" ? { borderStyle: "dashed", borderColor: "var(--primary-dim)", color: "var(--primary)" } : undefined}>
                    {tiers[a.tier]}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-4">
              <TermBlock lines={["curl -LO https://atlas.aziro.com/data/site-data.json"]} />
            </div>
            <a className="link mt-3 inline-flex items-center gap-1" style={{ fontSize: 12.5 }} href="https://github.com/aziron-ai/atlas/tree/main/data" target="_blank" rel="noreferrer">
              Browse all raw artifacts on GitHub <ExternalLink className="h-3 w-3" aria-hidden />
            </a>
          </div>

          <div className="panel p-5" data-testid="provenance">
            <div className="kicker mb-4">Provenance</div>
            <dl className="mono flex flex-col gap-2.5" style={{ fontSize: 12.5 }}>
              {[
                ["scoring model", r.method.scoringModel],
                ["sampling", r.method.sampling],
                ["coverage", `${r.method.cells} cells · ${r.method.modelCalls} model calls`],
                ["native", "15 callers + 3 decoys, by construction"],
                ["fresh-run host", f.platform],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4">
                  <dt className="shrink-0" style={{ color: "var(--faint)" }}>{k}</dt>
                  <dd className="text-right" style={{ color: "var(--text)" }}>{v}</dd>
                </div>
              ))}
            </dl>
            <div className="kicker mb-3 mt-5">Fresh-run tool pins</div>
            <div className="flex flex-wrap gap-1.5">
              {f.tools
                .map((t) => {
                  // pull the version-looking token out of raw `--version` output
                  const m = String(t.version || "").match(/v?\d+\.\d+[^\s(),]*/);
                  return { tool: t.tool, pin: m ? m[0] : t.tool === "atlas" ? "dev" : null, full: t.version };
                })
                .filter((t) => t.pin)
                .slice(0, 10)
                .map((t) => (
                  <span key={t.tool} className="chip" title={t.full}>
                    {t.tool} {t.pin}
                  </span>
                ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ============================ install =================================== */

// Install commands follow the released version carried in site-data.json —
// bump package.json, re-run build-site-data, and the URLs stay current.
const installTabs = (v) => ({
  homebrew: {
    label: "Homebrew",
    sub: "macOS cask",
    lines: ["brew install --cask aziron-ai/atlas/atlas", "atlas version"],
  },
  npm: {
    label: "npm",
    sub: "node wrapper",
    lines: ["npm install -g @aziron/atlas", "atlas version"],
  },
  pip: {
    label: "pip",
    sub: "Python 3.9+ virtual environment",
    lines: ["python -m pip install aziron-atlas", "atlas --version"],
  },
  linux: {
    label: "Linux",
    sub: "amd64 / arm64",
    lines: [
      `curl -LO https://github.com/aziron-ai/atlas/releases/download/v${v}/atlas_${v}_linux_amd64.tar.gz`,
      `tar -xzf atlas_${v}_linux_amd64.tar.gz`,
      "sudo install -m 0755 atlas /usr/local/bin/atlas",
      "atlas version",
    ],
  },
});

function UsageStep({ n, title, line, copy }) {
  return (
    <div data-testid="usage-step" className="panel min-w-0 p-5">
      <div className="flex items-center gap-3">
        <span
          className="mono grid place-items-center rounded-full"
          style={{ width: 26, height: 26, background: "var(--surface-raised)", border: "1px solid var(--line-strong)", color: "var(--primary)", fontSize: 12, fontWeight: 600 }}
        >
          {n}
        </span>
        <h3 className="font-semibold" style={{ fontSize: 15 }}>{title}</h3>
      </div>
      <div className="mt-4">
        <TermBlock lines={[line]} />
      </div>
      <p className="mt-3" style={{ fontSize: 12.5, lineHeight: 1.5, color: "var(--muted)" }}>{copy}</p>
    </div>
  );
}

function Install({ version }) {
  const [tab, setTab] = useState("homebrew");
  const INSTALL_TABS = useMemo(() => installTabs(version), [version]);
  return (
    <section id="install" data-testid="install" className="shell py-16" aria-labelledby="install-title">
      <SectionHeader
        id="install-title"
        kicker="13 · Install & connect"
        title="One local binary, a SQLite graph, MCP for agents"
        actions={
          <>
            <a className="focusring chip" href="https://github.com/aziron-ai/atlas/releases/latest" target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}>
              releases/latest <ExternalLink className="h-3 w-3" aria-hidden />
            </a>
            <a className="focusring chip" href="https://github.com/aziron-ai/atlas/pkgs/npm/atlas" target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}>
              npm
            </a>
          </>
        }
      >
        The default database is <span className="mono">sqlite://./.atlas/atlas.db</span> — no shared server required.
        Retrieval defaults to <span className="mono" style={{ color: "var(--primary)" }}>--detail high</span>, the
        knob’s sweet spot.
      </SectionHeader>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div className="panel min-w-0 p-5">
          <div className="seg mb-4" role="tablist" aria-label="Install method">
            {Object.entries(INSTALL_TABS).map(([key, t]) => (
              <button
                key={key}
                type="button"
                role="tab"
                data-testid={`install-tab-${key}`}
                className="seg-btn focusring"
                data-active={tab === key}
                aria-selected={tab === key}
                onClick={() => setTab(key)}
              >
                {t.label}
              </button>
            ))}
          </div>
          {Object.entries(INSTALL_TABS).map(([key, t]) => (
            <div key={key} className={tab === key ? "" : "hidden"} aria-hidden={tab !== key}>
              <div className="kicker mb-3">{t.sub}</div>
              <TermBlock lines={t.lines} />
              {key === "linux" && (
                <p className="mt-3" style={{ fontSize: 12, color: "var(--faint)" }}>
                  Release assets also include .deb, .rpm and .apk packages for amd64 and arm64.
                </p>
              )}
            </div>
          ))}
        </div>

        <div className="grid min-w-0 gap-4">
          <UsageStep n="1" title="Index a repository" line="atlas index ." copy="Builds the local symbol, call, route and search graph into SQLite and reports discovery and indexing progress." />
          <UsageStep
            n="2"
            title="Retrieve code context"
            line={`atlas context --paths path/to/changed-file.go --query "review risk" --format json`}
            copy="Returns the compact context bundle this page benchmarks — callers, callees, routes — around any change."
          />
          <UsageStep
            n="3"
            title="Connect agents"
            line="atlas mcp --transport stdio"
            copy="Or use `atlas bootstrap --dry-run` to preview setup for Codex, Claude, and other supported assistants."
          />
        </div>
      </div>
    </section>
  );
}

/* ============================== app ===================================== */

function useScrollSpy(ids) {
  const [active, setActive] = useState(ids[0]);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return undefined;
    const sections = ids.map((id) => document.getElementById(id)).filter(Boolean);
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-50% 0px -45% 0px", threshold: [0, 0.25, 0.5] }
    );
    sections.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, [ids.join(",")]);
  return active;
}

function BenchmarkExperience({ data }) {
  const active = useScrollSpy(["hero", "summary", "knob", "languages", "versus", "field", "real", "agents", "agent-languages", "lsp-truth", "relevance", "graph", "evidence", "install"]);
  useReveal([data.version]);

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <ProductHeader version={data.version} active="benchmarks" />
      <ConsoleBar active={active} />
      <main id="main">
        <Hero data={data} />
        <ExecSummary data={data} />
        <DetailKnob data={data} />
        <MaturitySection data={data} />
        <Versus data={data} />
        <FieldSection data={data} />
        <RealRepo data={data} />
        <AgentBench data={data} />
        <AgentLanguages data={data} />
        <LspTruthSection data={data} />
        <RelevanceSection data={data} />
        <GraphSection />
        <EvidenceSection data={data} />
        <Install version={data.version} />
      </main>
      <footer className="hairline" style={{ marginTop: 8 }}>
        <div className="shell flex flex-col gap-2 py-8 sm:flex-row sm:items-center sm:justify-between">
          <span className="mono" style={{ fontSize: 12, color: "var(--faint)" }}>
            {data.report.label} · site data generated {data.generatedAt.slice(0, 10)}
          </span>
          <span className="mono" style={{ fontSize: 12, color: "var(--faint)" }}>
            Atlas v{data.version} · static, data-driven, self-contained
          </span>
        </div>
      </footer>
    </>
  );
}

function App() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const route = useSiteRoute();

  useEffect(() => {
    fetch("data/site-data.json", { cache: "no-store" })
      .then((r) => {
        if (!r.ok) throw new Error(`Unable to load site data: ${r.status}`);
        return r.json();
      })
      .then(setData)
      .catch((e) => {
        console.error(e);
        setError(e);
      });
  }, []);

  if (error) {
    return (
      <main className="shell py-16">
        <div className="panel p-6" style={{ borderColor: "var(--danger)" }}>
          <div className="kicker" style={{ color: "var(--danger)" }}>load error</div>
          <p className="mt-2" style={{ color: "var(--text)" }}>{error.message}</p>
        </div>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="shell py-24" aria-busy="true">
        <div className="panel p-6">
          <div className="kicker">loading</div>
          <div className="mt-4 flex flex-col gap-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-3 rounded" style={{ background: "var(--surface-raised)", width: `${80 - i * 18}%` }} />
            ))}
          </div>
          <p className="mono mt-5" style={{ fontSize: 12, color: "var(--faint)" }}>
            fetching data/site-data.json…
          </p>
        </div>
      </main>
    );
  }

  let view;
  if (route.view === "docs") view = <Documentation data={data} page={route.page} />;
  else if (route.view === "benchmarks") view = <BenchmarkExperience data={data} />;
  else view = <ProductHome data={data} />;
  return (
    <>
      {view}
      <CommandPalette />
      <ConsoleOverlay />
    </>
  );
}

/* Full-screen "Try now" Atlas Console overlay — opened by the hero button or ⌘K.
   Stays mounted after the first open (hidden, not unmounted) so reopening is
   instant and the terminal session survives. Click the backdrop to close. */
function ConsoleOverlay() {
  const [opened, setOpened] = useState(false);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const onOpen = () => { setOpened(true); setVisible(true); };
    window.addEventListener("atlas:console", onOpen);
    return () => window.removeEventListener("atlas:console", onOpen);
  }, []);
  // lock the page behind the overlay (wheel at the terminal's scroll boundary
  // must never scroll the page)
  useEffect(() => {
    if (!visible) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [visible]);
  if (!opened) return null;
  return (
    <div
      className="ac-overlay"
      style={visible ? undefined : { display: "none" }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) setVisible(false); }}
    >
      <AtlasConsole onClose={() => setVisible(false)} />
    </div>
  );
}

/* Mount heavy children only when the user nears them — the benchmarks page pays
   zero console cost (fetch/layout/engine) until §11 approaches the viewport. */
function LazyMount({ children, height = 620 }) {
  const ref = useRef(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") { setOn(true); return undefined; }
    const el = ref.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) { setOn(true); io.disconnect(); } }),
      { rootMargin: "500px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} style={{ display: "flex", flex: 1, minWidth: 0, ...(on ? null : { minHeight: height }) }}>
      {on ? children : null}
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
