import type { Load } from "hamur/app"
import { getDashboard } from "#server"

export const load = (async () => ({ summary: await getDashboard() })) satisfies Load
