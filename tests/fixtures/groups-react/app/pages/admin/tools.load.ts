import { createError, type Load } from "hamur/app"

export const load = (() => {
  throw createError({ status: 503, message: "the load of admin/tools ran" })
}) satisfies Load
