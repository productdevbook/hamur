import { useData, read } from "@hamur/adapter-preact"
import { loadDashTeamSlow } from "#server"

export const reads = { dashTeamSlow: read(loadDashTeamSlow) }

export default function TeamSlow() {
  const { dashTeamSlow: data } = useData(reads)
  return <p>{`Team Slow ${data?.note}`}</p>
}
