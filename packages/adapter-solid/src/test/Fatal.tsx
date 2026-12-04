import { createError } from "hamur/app"

export default function Fatal(): never {
  throw createError({ status: 500, fatal: true })
}
