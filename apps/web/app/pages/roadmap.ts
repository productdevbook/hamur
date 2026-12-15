import { useHead } from "@hamur/adapter-html"
import { ROADMAP_INTRO } from "../../lib/brand.ts"
import { escapeHtml } from "../../lib/html.ts"
import { ROADMAP } from "../../lib/roadmap-data.ts"
import type { Milestone } from "../../lib/roadmap-data.ts"
import { footer, rail } from "../../lib/shell.ts"
import type { TocItem } from "../../lib/shell.ts"
import { useSocial } from "../../lib/social.ts"

const TOC: TocItem[] = [
  { id: "short", label: "In short", depth: 0 },
  { id: "road", label: "The road to 1.0", depth: 0 },
]

const percent = ({ closed, total }: Milestone) => (total ? Math.round((100 * closed) / total) : 0)
const count = (milestone: Milestone) => `<span class="rm-count">${milestone.closed}/${milestone.total}</span>`
const id = (milestone: Milestone) => `<span class="rm-id">${escapeHtml(milestone.id)}</span>`
const phase = (title: string, sub: string, side: string) =>
  `<div class="rm-phase"><h3>${title}</h3><span>${sub}</span><span>${side}</span></div>`

export const meta = { hydrate: "islands", rules: { prerender: true } }

export default function Roadmap(): string {
  const description = "What is built, what is being built and what is planned before 1.0."
  useHead({ title: "Roadmap", meta: [{ name: "description", content: description }] })
  useSocial("Roadmap", description)
  const { milestones, generatedAt } = ROADMAP
  const done = milestones.filter((milestone) => milestone.closed >= milestone.total)
  const doing = milestones.filter((milestone) => milestone.closed > 0 && milestone.closed < milestone.total)
  const planned = milestones.filter((milestone) => milestone.closed === 0 && milestone.total > 0)
  const closed = milestones.reduce((sum, milestone) => sum + milestone.closed, 0)
  const total = milestones.reduce((sum, milestone) => sum + milestone.total, 0)
  const plural = (n: number) => `${n} ${n === 1 ? "milestone" : "milestones"}`

  const ribbon = milestones
    .map(
      (milestone) =>
        `<span title="${escapeHtml(`${milestone.id} · ${milestone.name} · ${milestone.closed}/${milestone.total}`)}" style="flex: ${milestone.total} 1 0; background: linear-gradient(to right, var(--accent) ${percent(milestone)}%, var(--raise) ${percent(milestone)}%)"></span>`,
    )
    .join("")

  const short = `<h2 id="short" class="ds-h2">In short</h2>
  <dl class="rm-stats">
    <div><dt>${done.length}/${milestones.length}</dt><dd>milestones done</dd></div>
    <div><dt>${closed}/${total}</dt><dd>items closed</dd></div>
    <div><dt>2027</dt><dd>1.0, the first stable release</dd></div>
  </dl>
  <figure class="rm-figure">
    <div class="rm-ribbon" role="img" aria-label="Every milestone, sized by its items; the filled part is done">${ribbon}</div>
    <figcaption class="rm-caption"><span>${escapeHtml(milestones[0]?.id ?? "")}</span><span>one block per milestone, as wide as its items</span><span>${escapeHtml(milestones.at(-1)?.id ?? "")}</span></figcaption>
  </figure>`

  const road = `<h2 id="road" class="ds-h2">The road to 1.0</h2>
  ${phase("Done", "used in the preview today", plural(done.length))}
  <ul class="ds-list rm-done">${done.map((milestone) => `<li class="ds-row">${id(milestone)}<span class="rm-name">${escapeHtml(milestone.name)}</span>${count(milestone)}</li>`).join("")}</ul>
  ${phase("In progress", "being built now", plural(doing.length))}
  <ul class="ds-list rm-doing">${doing
    .map(
      (milestone) =>
        `<li><span class="ds-row">${id(milestone)}<b>${escapeHtml(milestone.name)}</b>${count(milestone)}</span><p>${escapeHtml(milestone.goal)}</p><span class="rm-bar" role="img" aria-label="${milestone.closed} of ${milestone.total} done"><span style="width: ${percent(milestone)}%"></span></span></li>`,
    )
    .join("")}</ul>
  ${phase("Planned", "designed, not started", plural(planned.length))}
  <ul class="ds-list rm-planned">${planned.map((milestone) => `<li><span class="ds-row">${id(milestone)}<span class="rm-count">${milestone.total} items</span></span><b>${escapeHtml(milestone.name)}</b></li>`).join("")}</ul>
  ${phase("1.0", "the first stable release", "2027")}
  <p class="ds-p">All of the above, documented and security-checked.</p>`

  return `<main id="main" tabindex="-1" class="ds-main"><div class="ds-page">
  <h1 class="ds-h1">Roadmap</h1>
  <p class="rm-lead">${escapeHtml(ROADMAP_INTRO)} Counts come from the issue tracker on <time datetime="${generatedAt}">${generatedAt.slice(0, 10)}</time>.</p>
  ${short}
  ${road}
</div>${footer()}</main>${rail(TOC)}`
}
