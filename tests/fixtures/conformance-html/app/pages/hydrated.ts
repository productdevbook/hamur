import { useHydrated } from "@hamur/adapter-html"

export default function HydratedPage(): string {
  const hydrated = useHydrated()
  return `<main><h1>Hydrated</h1><button${hydrated() ? "" : " disabled"}>Ready</button></main>`
}
