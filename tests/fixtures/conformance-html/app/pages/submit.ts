import { useAction } from "@hamur/adapter-html"
import { saveSubmit } from "#server"

export default function SubmitPage(): string {
  const save = useAction(saveSubmit)
  return `<main><h1>Submit</h1><button type="button">Submit JSON</button><p>Saved: ${save.state?.saved ?? "none"}</p></main>`
}
