import { defineOgTemplate, escapeHtml } from "@hamur/og-image/template"
import { MARK } from "../../lib/brand.ts"
import { object } from "../../lib/objects.ts"
import type { ObjectName } from "../../lib/objects.ts"

/** The width of the title's column, beside the drawing. */
const COLUMN = 780

/** The colours of a drawing that fade into the yellow wall, and what the pictures draw instead. */
const ON_WALL: Partial<Record<ObjectName, Record<string, string>>> = {
  "m-auth": { "#f0a830": "#3a78d8" },
  "m-notifications": { "#f0a830": "#e4574c" },
  "m-icon": { "#f0a830": "#7c5cd6" },
  "p-deploy": { "#f5b542": "#e4574c", "#d98a1d": "#c9574c" },
  "p-island": { "#f0c878": "#b9794a" },
}

export const drawingOnWall = (name: ObjectName): string =>
  Object.entries(ON_WALL[name] ?? {}).reduce((svg, [from, to]) => svg.replaceAll(from, to), object(name))

/** The runs of a title that a line never splits: words, and the parts of a package name. */
const runsOf = (word: string): string[] => word.split(/(?<=\/)/)

/** A run's length in average glyphs: `@`, `m` and `w` take more room. */
const widthOf = (run: string): number => run.length + 0.6 * (run.match(/[@mw]/gi)?.length ?? 0)

/** A shorter title is set larger; the longest run still has to fit the column. */
function sizeOf(title: string): number {
  const longest = Math.max(...title.split(" ").flatMap(runsOf).map(widthOf))
  const byLength = title.length <= 12 ? 132 : title.length <= 22 ? 108 : title.length <= 30 ? 94 : 82
  return Math.min(byLength, Math.floor(COLUMN / (longest * 0.57)))
}

const titleHtml = (title: string): string =>
  title
    .split(" ")
    .map((word) =>
      runsOf(word)
        .map((run) => `<span>${escapeHtml(run)}</span>`)
        .join("<wbr>"),
    )
    .join(" ")

export default defineOgTemplate(
  ({ title, path, drawing }: { title: string; path: string; drawing: ObjectName }) => `<style>
  body { position: relative; background: #ffcb45; color: #14213d; font-family: "Inter Latin Opsz", sans-serif; -webkit-font-smoothing: antialiased; --wall: #ffcb45; --hole: #ffcb45 }
  .brand { position: absolute; left: 70px; top: 56px; display: flex; align-items: center; gap: 18px; font-size: 50px; font-weight: 700; letter-spacing: -0.03em }
  .brand svg { width: 76px; height: 56px; color: #14213d }
  h1 { position: absolute; left: 70px; bottom: 156px; width: ${COLUMN}px; margin: 0; font-weight: 700; letter-spacing: -0.03em; line-height: 1.04; text-wrap: balance }
  h1 span { white-space: nowrap }
  .drawing { position: absolute; right: 70px; bottom: 110px; width: 250px; height: 250px }
  .drawing svg { width: 100%; height: 100%; display: block }
  .line { position: absolute; left: 0; right: 0; bottom: 0; height: 110px; border-top: 8px solid #3b4f7c; background: #14213d; display: flex; align-items: center; gap: 24px; padding: 0 70px; color: #fff; font: 600 38px "Paper Mono", monospace; white-space: nowrap }
  .verb { color: #ffcb45 }
  .stat { margin-left: 6px; padding: 4px 18px; border-radius: 8px; background: #8be3b4; color: #0a1224 }
</style>
<div class="brand">${MARK}hamur</div>
<h1 style="font-size:${sizeOf(title)}px">${titleHtml(title)}</h1>
<div class="drawing">${drawingOnWall(drawing)}</div>
<div class="line"><b class="verb">GET</b><span>${escapeHtml(path)}</span><b class="stat">200</b></div>`,
)
