import type { Load } from "hamur/app"
import { k78Go } from "#server"

export const load = (async () => ({ user: await k78Go() })) satisfies Load
