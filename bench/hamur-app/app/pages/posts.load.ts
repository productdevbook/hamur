import type { Load } from "hamur/app"

export const load = (({ fetch }) => fetch("/api/posts")) satisfies Load
