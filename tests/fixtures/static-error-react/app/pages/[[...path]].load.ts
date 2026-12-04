import { loadPath } from "#server"
import type { LoadContext } from "hamur/app"

export const load = ({ params, query }: LoadContext) => loadPath({ params, query })
