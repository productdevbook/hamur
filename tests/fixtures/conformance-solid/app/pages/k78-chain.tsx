import { Form, Link, Outlet, useData } from "@hamur/adapter-solid"
import { k78SignOut } from "#server"

export default function K78Chain() {
  const data = useData()
  return (
    <main>
      <h1>K78 chain</h1>
      <p>{`Data: ${JSON.stringify(data())}`}</p>
      <p>
        <Link to="/k78-chain/a">Chain a</Link>
      </p>
      <p>
        <Link to="/k78-chain/b">Chain b</Link>
      </p>
      <p>
        <Link to="/k78">K78 hub</Link>
      </p>
      <Form action={k78SignOut}>
        <button>Sign out</button>
      </Form>
      <Outlet />
    </main>
  )
}
