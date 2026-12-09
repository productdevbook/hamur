import { component$ } from "@qwik.dev/core"
import { createError } from "hamur/app"

export const meta = { layout: "keep" }

export default component$((): never => {
  throw createError({ message: "lay kaboom" })
})
