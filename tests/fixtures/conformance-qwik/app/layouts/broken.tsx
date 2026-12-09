import { component$ } from "@qwik.dev/core"
import { createError } from "hamur/app"

export default component$((): never => {
  throw createError({ status: 418, message: "layout teapot" })
})
