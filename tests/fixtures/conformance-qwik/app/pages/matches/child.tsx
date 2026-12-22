import { component$ } from "@qwik.dev/core"
import { read } from "@hamur/adapter-qwik"
import { loadMatchesChild } from "#server"

export const meta = { layout: "matches" }

export const reads = { matchesChild: read(loadMatchesChild) }

export default component$(() => <p>Matches child page</p>)
