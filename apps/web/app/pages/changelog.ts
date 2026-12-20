import { useAsyncData, useHead } from "@hamur/adapter-html"
import { getChangelog } from "#server"
import type { Change, Release } from "../../lib/changelog.ts"
import { escapeHtml } from "../../lib/html.ts"
import { footer, GITHUB_URL, rail, UI_URL } from "../../lib/shell.ts"
import { useSocial } from "../../lib/social.ts"

const BREAKING = "Breaking Changes"

const longDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  })

const change = ({ scope, text, ref }: Change) =>
  `<li>${scope ? `<span class="cl-scope">${escapeHtml(scope)}</span>` : ""}<span class="cl-text">${text}</span>${ref ? `<a href="${escapeHtml(ref.url)}" rel="noreferrer" class="cl-ref">${escapeHtml(ref.label)}</a>` : ""}</li>`

const group = ({ title, changes }: Release["groups"][number]) =>
  `<section class="cl-group"${title === BREAKING ? " data-breaking" : ""}><h3>${escapeHtml(title)} <span>${changes.length}</span></h3><ul class="ds-list">${changes.map(change).join("")}</ul></section>`

function release(found: Release, latest: boolean): string {
  const tag = `${GITHUB_URL}/releases/tag/v${found.version}`
  const marks = [
    latest ? `<span class="cl-mark">Latest</span>` : "",
    found.groups.some(({ title }) => title === BREAKING) ? `<span class="cl-mark" data-breaking>Breaking</span>` : "",
  ].join("")
  return `<article class="cl-release" aria-labelledby="v${found.version}">
  <header class="cl-head"><h2 id="v${found.version}"><a href="#v${found.version}">${found.version}</a></h2><time datetime="${found.date}">${longDate(found.date)}</time>${marks}</header>
  <div class="cl-body">
  ${found.summary.map((text) => `<p class="cl-summary">${text}</p>`).join("")}
  ${found.groups.map(group).join("")}
  ${found.notes.map((text) => `<p class="cl-note">${text}</p>`).join("")}
  <p class="cl-links"><a href="${tag}" rel="noreferrer">Release on GitHub</a>${found.compare ? `<a href="${escapeHtml(found.compare)}" rel="noreferrer">Compare the code</a>` : ""}</p>
  </div></article>`
}

export const meta = { hydrate: "islands", rules: { prerender: true } }

export default function ChangelogPage(): string {
  const { data, error } = useAsyncData(getChangelog)
  if (error) throw error
  if (!data) return ""
  const description = "What changed in each version of Hamur: breaking changes, features and fixes."
  useHead({ title: "Changelog", meta: [{ name: "description", content: description }] })
  useSocial("Changelog", description)
  const { releases, earlier } = data
  const toc = [
    ...releases.map(({ version }) => ({ id: `v${version}`, label: version, depth: 0 as const })),
    { id: "earlier", label: "Earlier releases", depth: 0 as const },
  ]
  return `<main id="main" tabindex="-1" class="ds-main"><div class="ds-page">
  <h1 class="ds-h1">Changelog</h1>
  <p class="rm-lead">${description} Run <code>bunx hamur upgrade</code> to move every package to the latest one.</p>
  <p class="cl-other">The components have their own versions: <a href="${UI_URL}/changelog">the UI changelog</a>.</p>
  ${releases.map((found, i) => release(found, i === 0)).join("")}
  <section class="cl-earlier" aria-labelledby="earlier"><h2 id="earlier" class="ds-h2">Earlier releases</h2><p class="ds-p">${earlier}</p></section>
</div>${footer()}</main>${rail(toc)}`
}
