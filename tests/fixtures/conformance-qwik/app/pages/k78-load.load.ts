import type { Load } from "hamur/app"
import { k78Whoami } from "#server"

export const load = (async () => ({ user: await k78Whoami() })) satisfies Load
