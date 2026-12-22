import { component$ } from "@qwik.dev/core"
import { loadMoney } from "#server"
import { read } from "hamur/app"

export const reads = { money: read(loadMoney) }

export default component$(() => (
  <main>
    <h1>Money page</h1>
  </main>
))
