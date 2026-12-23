import { useData, read } from "@hamur/adapter-solid"
import { loadRenderBroken } from "#server"

export const reads = { renderBroken: read(loadRenderBroken) }

export default function RenderBroken() {
  const data = useData(reads)
  if (data().renderBroken.broken) throw new Error("render broke")
  return <h1>Render page ok</h1>
}
