import { Form } from "@hamur/adapter-react"
import { buyAsGuest } from "#server"

export default function Guest() {
  return (
    <Form action={buyAsGuest}>
      <button>Buy the handbook without an account</button>
    </Form>
  )
}
