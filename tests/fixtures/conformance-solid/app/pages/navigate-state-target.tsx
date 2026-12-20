import { useRoute } from "@hamur/adapter-solid"

export default function NavigateStateTarget() {
  const route = useRoute()
  return (
    <main>
      <h1>Navigate state target</h1>
      <p>{`State from: ${route().state.from ?? "none"}`}</p>
    </main>
  )
}
