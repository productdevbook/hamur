import { createError } from "hamur/app"

export default function BrokenLayout(): never {
  throw createError({ status: 418, message: "layout teapot" })
}
