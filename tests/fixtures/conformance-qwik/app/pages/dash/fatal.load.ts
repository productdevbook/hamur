import { createError } from "hamur/app"

export const load = () => {
  throw createError({ status: 500, message: "K61 fatal", fatal: true })
}
