import { useAsyncData, useHead } from "@hamur/adapter-html"
import { getChangelog } from "#server"
import type { Change, Release } from "../../lib/changelog.ts"
import { escapeHtml } from "../../lib/html.ts"
import { stand } from "../../lib/objects.ts"
import { choices, pageFoot, pageHead, requestLine, sheetMenu, toc } from "../../lib/page.ts"
import { GITHUB_URL, UI_URL } from "../../lib/shell.ts"
import { useSocial } from "../../lib/social.ts"
import changeFilter from "../components/change-filter.ts?script"
import tocScript from "../components/toc.ts?script"
import "../styles/docs.css"

const PATH = "/changelog"
const BREAKING = "Breaking Changes"

const longDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  })

const change = ({ scope, text, ref }: Change) =>
  `<li>${scope ? `<code>${escapeHtml(scope)}</code> ` : ""}${text}${ref ? ` <a class="ref" href="${escapeHtml(ref.url)}" rel="noreferrer">${escapeHtml(ref.label)}</a>` : ""}</li>`

const group = ({ title, changes }: Release["groups"][number]) =>
  `<div class="lg" data-kind="${escapeHtml(title)}"><h3>${escapeHtml(title)} <span>${changes.length}</span></h3><ul>${changes.map(change).join("")}</ul></div>`

function release(found: Release, latest: boolean): string {
  const marks = [
    latest ? "<b>Latest</b>" : "",
    found.groups.some(({ title }) => title === BREAKING) ? `<b class="brk">Breaking</b>` : "",
  ].join("")
  return `<section class="rel" data-release aria-labelledby="v${found.version}"><header><h2 id="v${found.version}">${found.version}</h2><p><time datetime="${found.date}">${longDate(found.date)}</time>${marks}</p></header><div>${found.summary.map((text) => `<p class="sum">${text}</p>`).join("")}${found.groups.map(group).join("")}${found.notes.map((text) => `<p>${text}</p>`).join("")}<p class="rl"><a href="${GITHUB_URL}/releases/tag/v${found.version}" rel="noreferrer">Release on GitHub</a>${found.compare ? `<a href="${escapeHtml(found.compare)}" rel="noreferrer">Compare the code</a>` : ""}</p></div></section>`
}

export const meta = { hydrate: "islands", rules: { prerender: true } }

export default function ChangelogPage(): string {
  const { data, error } = useAsyncData(getChangelog)
  if (error) throw error
  if (!data) return ""
  const description = "What changed in each version of Hamur: breaking changes, features and fixes."
  useHead({
    title: "Changelog",
    meta: [{ name: "description", content: description }],
    script: [tocScript, changeFilter],
  })
  useSocial("Changelog", description, { path: PATH, drawing: "o-tag" })
  const { releases, earlier } = data
  const versions = toc(
    [
      ...releases.map(({ version, date }) => ({
        id: `v${version}`,
        label: `${version} <span>${longDate(date)}</span>`,
        depth: 0 as const,
      })),
      { id: "earlier", label: "Earlier releases", depth: 0 as const },
    ],
    "Versions",
  )
  const kinds = [...new Set(releases.flatMap(({ groups }) => groups.map(({ title }) => title)))]
  return `${pageHead(PATH, {
    title: "Changelog",
    lead: "What changed in each version. <code>bunx hamur upgrade</code> moves every package to the latest one.",
    object: stand("o-tag"),
  })}
${requestLine(PATH)}
${sheetMenu(PATH)}
<div class="wrap lgrid"><div class="lside">${versions}</div>
<main id="main" tabindex="-1">${choices("change", "Kind of change", [{ value: "", label: "All changes" }, ...kinds.map((kind) => ({ value: kind, label: kind }))])}
${releases.map((found, at) => release(found, at === 0)).join("")}
<section class="rel" aria-labelledby="earlier"><header><h2 id="earlier">Earlier</h2></header><div><p>${earlier}</p><p>The components have their own versions: <a href="${UI_URL}/changelog">the UI changelog</a>.</p></div></section>
${pageFoot(PATH)}</main></div>`
}
