import type { Entries, Load } from "hamur/app"
import { getProduct, listProducts } from "../../../server/index.ts"

export const entries = (async () => (await listProducts()).map(({ id }) => ({ id }))) satisfies Entries
export const dynamicParams = false

export const load = (async ({ params }) => ({ product: await getProduct({ id: params.id as string }) })) satisfies Load
