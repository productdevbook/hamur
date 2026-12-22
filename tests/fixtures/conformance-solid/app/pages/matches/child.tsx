import { read } from "@hamur/adapter-solid"
import { loadMatchesChild } from "#server"

export const meta = { layout: "matches" }

export const reads = { matchesChild: read(loadMatchesChild) }

export default function MatchesChild() {
  return <p>Matches child page</p>
}
