import { component$ } from "@qwik.dev/core"
import { ClientOnly, DevOnly, Time, useHydrated, useId } from "@hamur/adapter-qwik"
import { Counter } from "#app/components/counter.tsx"

export default component$(() => {
  const hydrated = useHydrated()
  const id = useId()
  return (
    <main>
      <h1>Client parts</h1>
      <p id="hydrated">Hydrated: {String(hydrated.value)}</p>
      <p id="id">Id: {id ? "set" : "empty"}</p>
      <ClientOnly fallback={<p id="client-fallback">Client fallback</p>}>
        <p id="client-content">Client content</p>
        <Counter />
      </ClientOnly>
      <DevOnly fallback={<p id="dev-fallback">Not dev</p>}>
        <p id="dev-content">Dev content</p>
      </DevOnly>
      <Time datetime="2026-03-04T05:06:07Z" id="when" year="numeric" month="long" day="numeric" timeZone="UTC" />
    </main>
  )
})
