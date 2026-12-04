import { ClientFallback, ClientOnly, DevOnly, useHydrated, useId } from "@hamur/adapter-react"

function MapView() {
  if (typeof window === "undefined") throw new Error("The map needs a browser")
  return <div id="map" />
}

export default function Widgets() {
  const hydrated = useHydrated()
  const id = useId()
  return (
    <section>
      <label htmlFor={id}>Search</label>
      <input id={id} disabled={!hydrated} />
      <ClientOnly fallback={<span>Loading chart</span>}>
        <canvas />
      </ClientOnly>
      <DevOnly>
        <pre>debug panel</pre>
      </DevOnly>
      <ClientFallback fallback={<p>The map shows after the page loads</p>}>
        <MapView />
      </ClientFallback>
    </section>
  )
}
