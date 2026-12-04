import { Form, useAction } from "@hamur/adapter-solid"
import { pickKeyless } from "#server"

export default function KeylessPage() {
  const first = useAction(pickKeyless, { instance: "first" })
  const second = useAction(pickKeyless, { instance: "second" })
  return (
    <main>
      <h1>Keyless</h1>
      <Form action={pickKeyless} instance="first">
        <input type="hidden" name="which" value="first" />
        <button>Keyless first</button>
      </Form>
      <p>{`First result: ${first.state()?.which ?? "none"}`}</p>
      <Form action={pickKeyless} instance="second">
        <input type="hidden" name="which" value="second" />
        <button>Keyless second</button>
      </Form>
      <p>{`Second result: ${second.state()?.which ?? "none"}`}</p>
    </main>
  )
}
