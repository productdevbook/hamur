import type { Load } from "hamur/app"

export const load = (({ params }) => ({ keys: Object.keys(params) })) satisfies Load
