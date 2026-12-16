import { component$ } from "@qwik.dev/core"
import CopyButton from "../components/CopyButton.tsx"

export default component$(() => (
  <main>
    <h1>Page script static</h1>
    <CopyButton />
    <CopyButton />
  </main>
))
