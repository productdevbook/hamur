import { createError } from "hamur/app"

export const load = (): never => {
  throw createError({ status: 500, message: "The loader failed" })
}
