import { useData } from "@hamur/adapter-html"

export default function K61RenderBroken(): string {
  if (useData<{ broken: boolean }>().broken) throw new Error("K61 render broke")
  return `<h1>K61 render ok</h1>`
}
