import type { Load } from "hamur/app"
import { k78Whoami } from "#server"

let runs = 0

export const load = (async () => ({ user: await k78Whoami(), runs: ++runs })) satisfies Load
