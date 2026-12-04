import { useData } from "@hamur/adapter-preact"

export default function RenderBroken() {
  const { broken } = useData<{ broken: boolean }>()
  if (broken) throw new Error("render broke")
  return <h1>Render page ok</h1>
}
