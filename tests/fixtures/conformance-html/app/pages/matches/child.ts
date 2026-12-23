import { read } from "@hamur/adapter-html"
import { loadMatchesChild } from "#server"

export const meta = { layout: "matches" }

export const reads = { matchesChild: read(loadMatchesChild) }

export default function MatchesChild(): string {
  return "<p>Matches child page</p>"
}
