import { useData } from "@hamur/adapter-preact"

export default function Child() {
  const data = useData<{ child: string }>()
  return <p>Child data: {data.child}</p>
}
