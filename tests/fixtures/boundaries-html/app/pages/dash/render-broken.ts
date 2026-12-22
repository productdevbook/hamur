import { useData, read } from "@hamur/adapter-html"
import { loadRenderBroken } from "#server"

export const reads = { renderBroken: read(loadRenderBroken) }

export default function RenderBroken(): string {
  if (useData(reads).renderBroken.broken) throw new Error("render broke")
  return `<h1>Render page ok</h1>`
}
