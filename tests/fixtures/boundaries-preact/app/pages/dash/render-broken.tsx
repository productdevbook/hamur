import { useData, read } from "@hamur/adapter-preact"
import { loadRenderBroken } from "#server"

export const reads = { renderBroken: read(loadRenderBroken) }

export default function RenderBroken() {
  const {
    renderBroken: { broken },
  } = useData(reads)
  if (broken) throw new Error("render broke")
  return <h1>Render page ok</h1>
}
