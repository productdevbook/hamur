import { useData } from "@hamur/adapter-react"

export default function K61RenderBroken() {
  const { broken } = useData<{ broken: boolean }>()
  if (broken) throw new Error("K61 render broke")
  return <h1>K61 render ok</h1>
}
