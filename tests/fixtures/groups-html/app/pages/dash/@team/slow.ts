import { useData, read } from "@hamur/adapter-html"
import { loadDashTeamSlow } from "#server"

export const reads = { dashTeamSlow: read(loadDashTeamSlow) }

export default function TeamSlow(): string {
  const { dashTeamSlow: data } = useData(reads)
  return `<p>Team Slow ${data?.note}</p>`
}
