import type { Load } from "hamur/app"
import { k77Away } from "#server"

export const load = (async () => ({ value: await k77Away() })) satisfies Load
