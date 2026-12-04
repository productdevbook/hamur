import { getContact } from "#server"
import type { Route } from "./+types/[id]"

export const load = (async ({ params }) => ({ contact: await getContact({ id: params.id }) })) satisfies Route.Load
