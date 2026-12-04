import type { LoadContext } from "hamur/app"
import { countRender } from "#server"

export const load = async (ctx: LoadContext) => ({ ...(await countRender()), draft: ctx.draft })
