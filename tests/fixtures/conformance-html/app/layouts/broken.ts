import { createError } from "hamur/app"

export default function BrokenLayout(): string {
  throw createError({ status: 418, message: "layout teapot" })
}
