import { useRoute } from "@hamur/adapter-html"

export default function NavigateStateTarget(): string {
  const route = useRoute()
  return `<main><h1>Navigate state target</h1><p>State from: ${route.state.from ?? "none"}</p></main>`
}
