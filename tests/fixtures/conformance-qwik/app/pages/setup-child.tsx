import { component$ } from "@qwik.dev/core"
import { createError } from "hamur/app"

const SetupThrower = component$((): never => {
  throw createError({ status: 404, message: "setup missing" })
})

export default component$(() => (
  <main>
    <h1>Setup child</h1>
    <SetupThrower />
  </main>
))
