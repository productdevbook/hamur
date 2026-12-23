import { useAsyncData, useHead } from "@hamur/adapter-html"
import { getChangelog } from "#server"
import { asked, gist, inNumbers, isBreaking, longDate, releasePath } from "../../../lib/changelog.ts"
import type { Release } from "../../../lib/changelog.ts"
import { count } from "../../../lib/html.ts"
import { crumb, link } from "../../../lib/nav.ts"
import { article, block, frame, wall } from "../../../lib/page.ts"
import { cap, caps, command } from "../../../lib/parts.ts"
import { GITHUB_URL, UI_URL } from "../../../lib/shell.ts"
import { useSocial } from "../../../lib/social.ts"
import changelog from "../../components/changelog.ts?script"
import "../../styles/docs.css"

export const meta = { hydrate: "islands", rules: { prerender: true } }

const PATH = "/changelog"
const DESCRIPTION = "Every release of Hamur, and what stands between yours and the newest."

/** What the releases after `version` ask, shown when that version is pressed. */
function asks(release: Release, hidden: boolean): string {
  const { first, more } = asked(release)
  const rest = first.length ? `and ${more} more` : count(more, "breaking change")
  return `<div class="sv-asks" data-asks="${release.version}"${hidden ? " hidden" : ""}>${link(releasePath(release.version), release.version)}<ul>${first.map((text) => `<li>${text}</li>`).join("")}${more ? `<li class="more">${rest}</li>` : ""}</ul></div>`
}

function row(release: Release): string {
  const { version, date } = release
  const path = releasePath(version)
  const about = gist(release)
  return `<section class="sv-rel"${isBreaking(release) ? " data-brk" : ""}><header><h3 id="v${version}">${link(path, version)}</h3><p><time datetime="${date}">${longDate(date)}</time>${isBreaking(release) ? '<b class="sv-brk">Breaking</b>' : ""}</p></header><div>${about ? `<p>${about}</p>` : ""}<p class="sv-fine">${inNumbers(release)}. ${link(path, "The whole release", { "aria-label": `The whole release ${version}` })}</p></div></section>`
}

export default function ChangelogPage(): string {
  const { data, error } = useAsyncData(getChangelog)
  if (error) throw error
  if (!data) return ""
  useHead({ title: "Changelog", meta: [{ name: "description", content: DESCRIPTION }], script: [changelog] })
  useSocial("Changelog", DESCRIPTION, { path: PATH, drawing: "o-tag" })
  const { releases, earlier } = data
  const breaking = releases.filter(isBreaking)
  const [latest, yours] = releases as [Release, Release]
  const versions = releases
    .slice(1)
    .map(({ version }) =>
      cap(version, 48, { "aria-pressed": String(version === yours.version), "data-version": version }),
    )
  const html = `<div class="sv-filter"><h2 id="releases">Every release</h2>${caps(
    "Show",
    [
      cap(`All ${releases.length}`, 44, { "aria-pressed": "true", "data-show": "all" }),
      cap(`Breaking ${breaking.length}`, 44, { "aria-pressed": "false", "data-show": "breaking" }),
    ],
    { "data-only": true },
  )}</div><p class="sv-only" role="status" data-only-say>All ${releases.length} releases, the newest first.</p>${releases.map(row).join("")}<h2 id="earlier">Earlier</h2><p>${earlier}</p><p>The components have their own versions: <a href="${UI_URL}/changelog">the UI changelog</a>.</p>`
  return frame(`${wall({
    crumb: crumb(PATH, "Changelog"),
    title: "What changed since yours?",
    lead: "Press the version in your <code>package.json</code>.",
    object: caps("Your version", versions, { "data-since": true }),
  })}
${block(
  `<p class="sv-since-say" role="status" data-since-say><b>1 release is newer than ${yours.version}.</b> ${isBreaking(latest) ? "One asks something of you:" : "None of them breaks anything."}</p>${breaking
    .toReversed()
    .map((release) => asks(release, release !== latest))
    .join("")}${command("bunx hamur upgrade --major")}`,
  'data-first data-tone="soft" aria-label="What changed"',
)}
${article(
  html,
  {
    toc: [
      ...releases.map(({ version }) => ({ id: `v${version}`, label: version })),
      { id: "earlier", label: "Earlier" },
    ],
    source: `${GITHUB_URL}/blob/main/CHANGELOG.md`,
  },
  true,
)}`)
}
