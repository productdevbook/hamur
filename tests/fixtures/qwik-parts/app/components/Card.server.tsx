import { component$ } from "@qwik.dev/core"

export default component$((props: { text: string }) => (
  <p id="card" data-server="yes">
    Card: {props.text}
  </p>
))
