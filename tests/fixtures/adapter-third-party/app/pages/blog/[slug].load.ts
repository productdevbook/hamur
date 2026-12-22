import { loadBlogSlug } from "#server"
import type { LoadContext } from "hamur/app"

export const load = ({ params, query }: LoadContext) => loadBlogSlug({ params, query })
