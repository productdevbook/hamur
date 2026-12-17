import { useData } from "@hamur/adapter-preact"

export default function TeamSlow() {
  const data = useData<{ note: string }>()
  return <p>{`Team Slow ${data?.note}`}</p>
}
