import { useData, read } from "@hamur/adapter-solid"
import { loadDashTeamSlow } from "#server"

export const reads = { dashTeamSlow: read(loadDashTeamSlow) }

export default function TeamSlow() {
  const data = useData(reads)
  return <p>{`Team Slow ${data().dashTeamSlow.note}`}</p>
}
