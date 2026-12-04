import { Form, useAction } from "@hamur/adapter-react"
import { subscribe } from "../../server/index.ts"

export default function Subscribe() {
  const { failure, pending } = useAction(subscribe)
  return (
    <Form action={subscribe}>
      <input name="email" type="email" />
      <button disabled={pending}>Subscribe</button>
      {failure ? <p role="alert">Check the address</p> : null}
    </Form>
  )
}
