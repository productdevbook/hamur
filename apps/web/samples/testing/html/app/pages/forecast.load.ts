import type { Load } from "hamur/app"

export const load = (async ({ fetch }) => ({
  forecast: (await fetch("/api/forecast")) as { summary: string },
})) satisfies Load
