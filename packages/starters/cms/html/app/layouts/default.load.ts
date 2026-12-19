import type { Load } from "hamur/app"
import { menu } from "#server"

export const load = (async () => ({ menu: await menu() })) satisfies Load
