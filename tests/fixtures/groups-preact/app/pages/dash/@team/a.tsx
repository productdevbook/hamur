import { useData } from "@hamur/adapter-preact"

export default function TeamA() {
  const data = useData<{ note: string }>()
  return <p>{`Team A ${data?.note}`}</p>
}
