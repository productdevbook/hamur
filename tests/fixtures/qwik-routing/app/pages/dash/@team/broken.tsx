import { component$ } from "@qwik.dev/core"
import { read } from "@hamur/adapter-qwik"
import { createError } from "hamur/app"

function fail(): string {
  throw createError({ status: 503, message: "team down" })
}

export const reads = { team: read(fail) }

export default component$(() => <p>Team Broken</p>)
