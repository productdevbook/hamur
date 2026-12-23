import { useAsyncData, useHead, useRoute } from "@hamur/adapter-html"
import { getRelease, listVersions } from "#server"
import { dressed } from "../../../lib/article.ts"
import { gist, inNumbers, isBreaking, longDate, releasePath } from "../../../lib/changelog.ts"
import type { Change, Release } from "../../../lib/changelog.ts"
import { count, escapeHtml } from "../../../lib/html.ts"
import { pager, trail } from "../../../lib/nav.ts"
import { article, frame, tocOf, wall } from "../../../lib/page.ts"
import { render } from "../../../lib/render.ts"
import { GITHUB_URL } from "../../../lib/shell.ts"
import { useSocial } from "../../../lib/social.ts"
import "../../styles/docs.css"

export const meta = { hydrate: "islands", rules: { prerender: true } }

export const entries = listVersions

/** A longer list of changes starts closed. */
const LONG = 12

const change = ({ scope, text, ref }: Change): string =>
  `<li>${scope ? `<code>${escapeHtml(scope)}</code> ` : ""}${text}${ref ? ` <a class="sv-pr" href="${escapeHtml(ref.url)}">${escapeHtml(ref.label)}</a>` : ""}</li>`

function group(release: Release, { title, changes }: Release["groups"][number]): string {
  const list = `<ul class="sv-changes">${changes.map(change).join("")}</ul>`
  const isOpen = changes.length <= LONG || (isBreaking(release) && title === release.groups[0]!.title)
  return `<h2 id="${title.toLowerCase().replace(/\s+/g, "-")}">${escapeHtml(title)} <span class="sv-count">${changes.length}</span></h2>${isOpen ? list : `<details class="u-details"><summary>Show ${count(changes.length, "change")}</summary>${list}</details>`}`
}

export default function ReleasePage(): string {
  const { params } = useRoute()
  const { data, error } = useAsyncData(getRelease, () => ({ version: String(params.version) }))
  if (error) throw error
  if (!data) return ""
  const { release, before, after, text } = data
  const { version, date, groups, compare } = release
  const path = releasePath(version)
  const title = `Hamur ${version}`
  const about = gist(release).replace(/<[^>]+>/g, "")
  const description = `${title}, ${longDate(date)}: ${inNumbers(release)}.${about ? ` ${/^.+?\.(?=\s|$)/.exec(about)?.[0] ?? about}` : ""}`
  useHead({ title, meta: [{ name: "description", content: description }] })
  useSocial(title, description, { path, drawing: "o-tag" })
  const html = `${render(dressed(text))}${groups.map((entry) => group(release, entry)).join("")}${compare ? `<p><a href="${escapeHtml(compare)}">Compare the code</a></p>` : ""}`
  const beside = (found: string | undefined) => found && { path: releasePath(found), title: found }
  return frame(
    `${wall({
      crumb: trail([["/changelog", "Changelog"]], version),
      title: `What changed in ${version}?`,
      lead: `${longDate(date)}. ${inNumbers(release)}.`,
    })}${article(
      `${html}${pager(beside(before) || undefined, beside(after) || { path: "/changelog", title: "All releases" })}`,
      {
        toc: tocOf(html),
        source: `${GITHUB_URL}/releases/tag/v${version}`,
      },
    )}`,
  )
}
