import { useData } from "@hamur/adapter-react"

export default function Child() {
  const data = useData<{ child: string }>()
  return <p>Child data: {data.child}</p>
}
