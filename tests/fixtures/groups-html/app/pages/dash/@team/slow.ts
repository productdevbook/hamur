import { useData } from "@hamur/adapter-html"

export default function TeamSlow(): string {
  const data = useData<{ note: string }>()
  return `<p>Team Slow ${data?.note}</p>`
}
