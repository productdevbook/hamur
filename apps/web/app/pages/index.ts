import { Link, useAsyncData, useHead } from "@hamur/adapter-html"
import { ContentRenderer } from "@hamur/content/html"
import type { MdElement } from "hamur/markdown"
import { getHome } from "#server"
import { SPONSOR } from "../../lib/brand.ts"
import { escapeHtml } from "../../lib/html.ts"
import { DISCORD_URL, GITHUB_URL, ICONS, ciSponsor, footer, rail } from "../../lib/shell.ts"
import type { TocItem } from "../../lib/shell.ts"
import { useSocial } from "../../lib/social.ts"
import { SPONSORS } from "../../lib/sponsors-data.ts"

const DESCRIPTION =
  "A full-stack web framework for Bun: zero dependencies, one core for React, Vue, Preact, Svelte, Solid, Angular and plain HTML, built for Bun, Node, Workers and static hosts."

const TOC: TocItem[] = [
  { id: "overview", label: "Overview", depth: 0 },
  { id: "handlers", label: "Server code is a handler", depth: 0 },
  { id: "adapters", label: "One core, six adapters", depth: 0 },
  { id: "deploy", label: "Deploy anywhere", depth: 0 },
  { id: "principles", label: "Principles", depth: 0 },
  { id: "sponsors", label: "Sponsors", depth: 0 },
]

const ADAPTERS: Array<[library: string, id: string, files: string, rendering: string]> = [
  ["React 19", "react", ".tsx", "streams"],
  ["Vue 3.5", "vue", ".vue", "renders a string"],
  ["Preact 11", "preact", ".tsx", "renders a string"],
  ["Svelte 5", "svelte", ".svelte", "renders a string"],
  ["Solid 1.9", "solid", ".tsx", "streams"],
  ["html", "html", ".ts", "no client library"],
]

const PRESETS: Array<[preset: string, runsOn: string]> = [
  ["bun", "Bun, the default"],
  ["node", "Node 26 (LTS) or newer"],
  ["static", "any static host"],
  ["cloudflare", "Cloudflare Workers"],
  ["vercel", "Vercel"],
  ["netlify", "Netlify"],
]

const PRINCIPLES: Array<[string, string]> = [
  [
    "Zero dependencies",
    "Every published package has an empty dependencies field. What Bun or the Web platform provides is used; what they do not is written here.",
  ],
  [
    "ESM and Web standards",
    "Request, Response, ReadableStream, URL and crypto.subtle everywhere. Node- or Bun-only APIs appear only in presets and storage drivers.",
  ],
  [
    "Neutral core",
    "The core knows routes, data, head, state and the server, and never imports a UI library. Every adapter passes the same conformance suite.",
  ],
  [
    "Bun builds, everything runs",
    "hamur dev and hamur build need Bun. The built output runs on Bun, Node 26 or newer, Cloudflare Workers and static hosts.",
  ],
  [
    "Nuxt's ergonomics",
    "A Nuxt user recognises the folders and the names. Where Nuxt is Vue-specific, the form that works the same in every library is picked.",
  ],
]

const tiles = (items: string[]): string =>
  `<ul class="ds-list ds-card hp-tiles">${items.map((item) => `<li>${item}</li>`).join("")}</ul>`

export const meta = { hydrate: "islands", rules: { prerender: true } }

export default function Home(): string {
  const { data, error } = useAsyncData(getHome)
  if (error) throw error
  if (!data) return ""
  const { page } = data
  const block = data.block as MdElement
  useHead({ title: "A full-stack web framework for Bun", meta: [{ name: "description", content: DESCRIPTION }] })
  useSocial("A full-stack web framework for Bun", DESCRIPTION)

  const hero = `<section id="overview" aria-labelledby="hp-title">
  <p class="ds-row ds-eyebrow"><span>Bun</span><span aria-hidden="true">·</span><span>Zero dependencies</span><span aria-hidden="true">·</span><b>Six UI libraries</b></p>
  <h1 id="hp-title" class="hp-h1">A full-stack web framework for Bun.</h1>
  <p class="hp-lead">File-based pages, layouts, typed page data, a <code>server/</code> folder for APIs, deploy presets and modules. ESM only, with zero runtime dependencies, and one core under React, Vue, Preact, Svelte, Solid, Angular and plain HTML.</p>
  <div class="ds-row ds-actions">
    ${Link({ to: page, class: "ds-btn", "data-variant": "primary", children: "Get started" })}
    <a href="${GITHUB_URL}" class="ds-btn" rel="noreferrer">${ICONS.github}GitHub</a>
    <a href="${DISCORD_URL}" class="ds-btn" rel="noreferrer">${ICONS.discord}Discord</a>
    ${Link({ to: "/roadmap", class: "ds-btn", children: "Roadmap" })}
  </div>
</section>`

  const handlers = `<section aria-labelledby="handlers">
  <h2 id="handlers" class="ds-h2">Server code is a handler</h2>
  <p class="ds-p">A typed function in <code>server/</code> that pages call and, with a <code>route</code>, a URL too. This one answers <code>GET /api/hello</code> with <code>{"message":"Hello"}</code>.</p>
  <div class="hp-sample">${ContentRenderer({ value: ["root", {}, block] })}</div>
  <p class="ds-more">${Link({ to: `${page}#add-a-handler`, children: "Add a handler in Getting started" })}</p>
</section>`

  const adapters = `<section aria-labelledby="adapters">
  <h2 id="adapters" class="ds-h2">One core, six adapters</h2>
  <p class="ds-p">Routing, data, head, state and the server are the same everywhere. An adapter renders pages and layouts with its library and hands you the hooks; the library and its compiler are peers your app installs.</p>
  ${tiles(ADAPTERS.map(([library, id, files, rendering]) => Link({ to: "/adapters", class: "hp-tile", children: `<b>${escapeHtml(library)}</b><code>@hamur/adapter-${id}</code><span>${files} · ${rendering}</span>` })))}
  <p class="ds-more">${Link({ to: "/adapters#what-differs", children: "What differs between them" })}</p>
</section>`

  const deploy = `<section aria-labelledby="deploy">
  <h2 id="deploy" class="ds-h2">Deploy anywhere</h2>
  <p class="ds-p">A preset shapes <code>.output/</code> for one platform. Choose it with <code>--preset</code>; <code>hamur generate</code> prerenders every route it reaches from <code>/</code> for a static host.</p>
  ${tiles(PRESETS.map(([preset, runsOn]) => Link({ to: `/deploy/presets/${preset}`, class: "hp-tile", children: `<b>${preset[0]!.toUpperCase()}${preset.slice(1)}</b><code>--preset ${preset}</code><span>${escapeHtml(runsOn)}</span>` })))}
  <p class="ds-more">${Link({ to: "/deploy", children: "Every preset in Deploy" })}</p>
</section>`

  const principles = `<section aria-labelledby="principles">
  <h2 id="principles" class="ds-h2">Principles</h2>
  <dl class="ds-defs">${PRINCIPLES.map(([title, text]) => `<div><dt>${escapeHtml(title)}</dt><dd>${escapeHtml(text)}</dd></div>`).join("")}</dl>
</section>`

  const cards = SPONSORS.sponsors
    .map(
      (sponsor) =>
        `<li><a href="https://github.com/${escapeHtml(sponsor.login)}" rel="noreferrer" class="ds-row hp-sponsor"><img src="${escapeHtml(sponsor.avatar)}" alt="" width="32" height="32" loading="lazy"><span>${escapeHtml(sponsor.name)}</span></a></li>`,
    )
    .join("")
  const sponsors = `<section aria-labelledby="sponsors">
  <h2 id="sponsors" class="ds-h2">Sponsors</h2>
  <p class="ds-p">${escapeHtml(SPONSOR.lead)}${escapeHtml(SPONSOR.text)} ${escapeHtml(SPONSOR.thanks)}</p>
  ${cards ? `<ul class="ds-list hp-sponsors" aria-label="Sponsors">${cards}</ul>` : ""}
  <div class="ds-row ds-actions">
    <a href="${SPONSOR.url}" class="ds-btn" data-variant="primary" rel="noreferrer">Become a sponsor</a>
    <a href="${GITHUB_URL}/issues" class="ds-btn" rel="noreferrer">Share feedback</a>
  </div>
  <div class="hp-ci">${ciSponsor("ns-cutout-home")}</div>
</section>`

  return `<main id="main" tabindex="-1" class="ds-main"><div class="ds-page">${hero}${handlers}${adapters}${deploy}${principles}${sponsors}</div>${footer()}</main>${rail(TOC)}`
}
