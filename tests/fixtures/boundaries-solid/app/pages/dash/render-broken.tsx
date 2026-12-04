import { useData } from "@hamur/adapter-solid"

export default function RenderBroken() {
  const data = useData<{ broken: boolean }>()
  if (data().broken) throw new Error("render broke")
  return <h1>Render page ok</h1>
}
