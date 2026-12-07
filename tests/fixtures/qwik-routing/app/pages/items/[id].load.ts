import type { Load } from "hamur/app"

export const load = (({ params }) => ({ title: `Item ${params.id} data` })) satisfies Load
