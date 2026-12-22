import { useData, read } from "@hamur/adapter-html"
import { loadK61RenderBroken } from "#server"

export const reads = { k61RenderBroken: read(loadK61RenderBroken) }

export default function K61RenderBroken(): string {
  if (useData(reads).k61RenderBroken.broken) throw new Error("K61 render broke")
  return `<h1>K61 render ok</h1>`
}
