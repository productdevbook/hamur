import { useData } from "@hamur/adapter-solid"

export default function TeamSlow() {
  const data = useData<{ note: string }>()
  return <p>{`Team Slow ${data()?.note}`}</p>
}
