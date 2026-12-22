import { read, searchParam } from "@hamur/adapter-qwik"
import { getPost } from "#server"

export { default } from "./a.tsx"

export const meta = { layout: false, key: "keyed" }

export const reads = { post: read(getPost, { id: "keyed", view: searchParam("view") }) }
