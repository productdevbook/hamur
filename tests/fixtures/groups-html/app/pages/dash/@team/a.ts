import { useData } from "@hamur/adapter-html"

export default function TeamA(): string {
  const data = useData<{ note: string }>()
  return `<p>Team A ${data?.note}</p>`
}
