import { component$ } from "@qwik.dev/core"

export default component$((): never => {
  throw new Error("setup secret")
})
