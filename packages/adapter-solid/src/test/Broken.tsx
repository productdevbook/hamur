import { createError } from "hamur/app"

export default function Broken(): never {
  throw createError({ status: 500, message: "page broke" })
}
