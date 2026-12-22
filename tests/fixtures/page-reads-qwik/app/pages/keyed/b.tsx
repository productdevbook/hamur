import { read } from "@hamur/adapter-qwik"
import { getVisit } from "#server"

export { default } from "./a.tsx"

export const meta = { layout: false, key: "keyed" }

export const reads = { visit: read(getVisit) }
