import type { Load } from "hamur/app"
import { k77Missing } from "#server"

export const load = (async () => ({ value: await k77Missing() })) satisfies Load
