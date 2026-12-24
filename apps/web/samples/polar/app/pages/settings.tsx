import { Form } from "@hamur/adapter-react"
import { deleteAccount, logOut } from "#server"

export default function Settings() {
  return (
    <>
      <Form action={deleteAccount} reloadDocument>
        <button>Delete my account</button>
      </Form>
      <Form action={logOut} reloadDocument>
        <button>Log out</button>
      </Form>
    </>
  )
}
