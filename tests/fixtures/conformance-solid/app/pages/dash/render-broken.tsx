import { useData } from "@hamur/adapter-solid"

export default function K61RenderBroken() {
  const data = useData<{ broken: boolean }>()
  if (data().broken) throw new Error("K61 render broke")
  return <h1>K61 render ok</h1>
}
