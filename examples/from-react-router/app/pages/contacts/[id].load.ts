import type { Load } from "hamur/app"
import { getContact } from "#server"

export const load = (async ({ params }) => ({ contact: await getContact({ id: params.id as string }) })) satisfies Load
