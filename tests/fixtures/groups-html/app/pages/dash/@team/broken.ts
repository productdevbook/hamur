import { loadDashTeamBroken } from "#server"
import { read } from "hamur/app"

export const reads = { dashTeamBroken: read(loadDashTeamBroken) }

export default function TeamBroken(): string {
  return "<p>Team Broken</p>"
}
