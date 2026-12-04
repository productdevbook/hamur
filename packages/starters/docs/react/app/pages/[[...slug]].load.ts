import type { Load } from "hamur/app"
import { queryCollectionNavigation } from "@hamur/content/query"

export const load = (() => queryCollectionNavigation("docs")) satisfies Load
