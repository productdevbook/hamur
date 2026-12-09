import type { Load } from "hamur/app"
import { k77Read } from "#server"

export const load = (async () => ({ value: await k77Read({ from: "k77" }) })) satisfies Load
