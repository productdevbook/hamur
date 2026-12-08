import { component$ } from "@qwik.dev/core"
import Logo from "../logo.svg?component"

export default component$(() => (
  <main>
    <h1>SVG</h1>
    <Logo class="logo" title="Hamur" />
    <Logo class="logo" />
  </main>
))
