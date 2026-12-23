import { useData, read } from "@hamur/adapter-preact"
import { loadK61RenderBroken } from "#server"

export const reads = { k61RenderBroken: read(loadK61RenderBroken) }

export default function K61RenderBroken() {
  const {
    k61RenderBroken: { broken },
  } = useData(reads)
  if (broken) throw new Error("K61 render broke")
  return <h1>K61 render ok</h1>
}
