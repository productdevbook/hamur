import { loadDashTeamBroken } from "#server"
import { read } from "hamur/app"

export const reads = { dashTeamBroken: read(loadDashTeamBroken) }

export default function TeamBroken() {
  return <p>Team Broken</p>
}
