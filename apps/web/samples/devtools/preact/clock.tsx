import { useHydrated } from "@hamur/adapter-preact"

export default function Clock() {
  const hydrated = useHydrated()
  return <p>{hydrated ? new Date().toLocaleTimeString() : "--:--"}</p>
}
