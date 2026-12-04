import { useData } from "@hamur/adapter-html"

export default function RenderBroken(): string {
  if (useData<{ broken: boolean }>().broken) throw new Error("render broke")
  return `<h1>Render page ok</h1>`
}
