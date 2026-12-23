import { useHead } from "@hamur/adapter-html"
import { ROADMAP_INTRO } from "../../lib/brand.ts"
import { count, escapeHtml } from "../../lib/html.ts"
import { pageFoot, pageHead, requestLine, sheetMenu } from "../../lib/page.ts"
import { ROADMAP } from "../../lib/roadmap-data.ts"
import type { Milestone } from "../../lib/roadmap-data.ts"
import { useSocial } from "../../lib/social.ts"
import "../styles/docs.css"

const PATH = "/roadmap"

const percent = ({ closed, total }: Milestone) => (total ? Math.round((100 * closed) / total) : 0)
const number = (n: number) => n.toLocaleString("en-US")
const fact = (value: string, label: string) => `<div><dt>${label}</dt><dd>${value}</dd></div>`

export const meta = { hydrate: "islands", rules: { prerender: true } }

export default function Roadmap(): string {
  const description = "What is built, what is being built and what is planned before 1.0."
  useHead({ title: "Roadmap", meta: [{ name: "description", content: description }] })
  useSocial("Roadmap", description, { path: PATH, drawing: "o-book" })
  const { milestones, generatedAt } = ROADMAP
  const done = milestones.filter((milestone) => milestone.closed >= milestone.total)
  const doing = milestones.filter((milestone) => milestone.closed > 0 && milestone.closed < milestone.total)
  const planned = milestones.filter((milestone) => milestone.closed === 0 && milestone.total > 0)
  const sum = (key: "closed" | "total") => milestones.reduce((total, milestone) => total + milestone[key], 0)
  const facts = `<dl class="rstat" id="short">${fact(`${done.length} of ${milestones.length}`, "milestones done")}${fact(`${number(sum("closed"))} of ${number(sum("total"))}`, "items closed")}${fact("2027", "1.0, the first stable release")}</dl>`
  const ribbon = milestones
    .map(
      (milestone) =>
        `<i style="flex-grow:${Math.max(milestone.total, 1)};--p:${percent(milestone)}%" title="${escapeHtml(`${milestone.name}, ${milestone.closed} of ${milestone.total}`)}"></i>`,
    )
    .join("")
  return `${pageHead(PATH, { title: "Roadmap", lead: escapeHtml(ROADMAP_INTRO), object: facts })}
<div class="ribbon" role="img" aria-label="One file for each milestone, as wide as its items; the filled part is done"><div class="wrap">${ribbon}</div></div>
${requestLine(PATH, { toc: false })}
${sheetMenu(PATH)}
<main id="main" tabindex="-1" class="wrap road"><p class="fine" id="road">Each file is one milestone, as wide as its items. Counts come from the issue tracker on <time datetime="${generatedAt}">${generatedAt.slice(0, 10)}</time>.</p>
<section aria-labelledby="doing"><h2 id="doing">Being built now</h2><ul class="rdoing">${doing.map((milestone) => `<li><p><b>${escapeHtml(milestone.name)}</b><span>${milestone.closed} of ${milestone.total}</span></p><div class="rbar" aria-hidden="true"><i style="width:${percent(milestone)}%"></i></div><p>${escapeHtml(milestone.goal)}</p></li>`).join("")}</ul></section>
<section aria-labelledby="planned"><h2 id="planned">Designed, not started</h2><ul class="rplan">${planned.map((milestone) => `<li><b>${escapeHtml(milestone.name)}</b><span>${count(milestone.total, "item")}</span></li>`).join("")}</ul></section>
<section aria-labelledby="done"><h2 id="done">In the preview today</h2><ul class="rdone">${done.map((milestone) => `<li><b>${escapeHtml(milestone.name)}</b><span>${milestone.closed}</span></li>`).join("")}</ul></section>
${pageFoot(PATH)}</main>`
}
