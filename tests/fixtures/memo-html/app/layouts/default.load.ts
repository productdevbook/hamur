import type { Load } from "hamur/app"
import { getUser } from "#server"

export const load = (async ({ fetch }) => ({
  user: await getUser(),
  me: await fetch<{ hits: number }>("/api/me"),
})) satisfies Load
