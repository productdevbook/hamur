import { useRoute, useRouter } from "@hamur/adapter-react"

export default function Wizard() {
  const route = useRoute()
  const router = useRouter()
  const step = Number(route.state.step ?? 1)
  return (
    <div>
      <p>Step {step}</p>
      <button type="button" onClick={() => router.pushState("", { step: step + 1 })}>
        Next
      </button>
      <button type="button" onClick={() => router.replaceState("", { step })}>
        Keep
      </button>
      <button type="button" onClick={() => router.navigate("/wizard/done", { state: { from: step } })}>
        Finish
      </button>
    </div>
  )
}
