import { useAction } from "@hamur/adapter-solid"
import { saveSubmit } from "#server"

export default function SubmitPage() {
  const save = useAction(saveSubmit)
  return (
    <main>
      <h1>Submit</h1>
      <button type="button" onClick={() => void save.run({ title: "json" })}>
        Submit JSON
      </button>
      <p>{`Saved: ${save.state()?.saved ?? "none"}`}</p>
    </main>
  )
}
