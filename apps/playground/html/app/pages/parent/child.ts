import { useData } from "@hamur/adapter-html"

export default function Child(): string {
  const data = useData<{ child: string }>()
  return `<p>Child data: ${data?.child}</p>`
}
