import { component$ } from "@qwik.dev/core"
import { Outlet } from "../outlet.tsx"

export default component$(() => (
  <main data-layout="docs">
    <h1>Docs</h1>
    <Outlet level={2} />
  </main>
))
