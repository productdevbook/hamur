import type { Load } from "hamur/app"
import { k78Row } from "#server"

export const load = (async () => k78Row()) satisfies Load
