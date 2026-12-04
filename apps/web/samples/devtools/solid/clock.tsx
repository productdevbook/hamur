import { useHydrated } from "@hamur/adapter-solid"

export default function Clock() {
  const hydrated = useHydrated()
  return <p>{hydrated() ? new Date().toLocaleTimeString() : "--:--"}</p>
}
