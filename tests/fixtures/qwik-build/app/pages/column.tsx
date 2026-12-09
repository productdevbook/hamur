import { component$ } from "@qwik.dev/core"
import { useHead } from "@hamur/adapter-qwik"

export const meta = { layout: "column" }

const STYLE =
  "body{margin:0;display:flex;flex-direction:column;min-height:100vh}#__hamur{display:flex;flex-direction:column;flex:1}main{flex:1}"

export default component$(() => {
  useHead({ style: [{ innerHTML: STYLE }] })
  return <p id="column">Column page</p>
})
