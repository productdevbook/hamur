import type { Load } from "hamur/app"
import { getAccount } from "#server"

export const load = (async () => ({ account: await getAccount() })) satisfies Load
