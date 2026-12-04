import { ClientOnly, useHydrated, useId } from "@hamur/adapter-react"

export default function Footer() {
  const hydrated = useHydrated()
  const id = useId()
  return (
    <footer>
      <label htmlFor={id}>Time zone</label>
      <output id={id}>{hydrated ? Intl.DateTimeFormat().resolvedOptions().timeZone : "UTC"}</output>
      <ClientOnly fallback={<span>Loading the clock</span>}>
        <time>{new Date().toLocaleTimeString()}</time>
      </ClientOnly>
    </footer>
  )
}
