import { component$ } from "@qwik.dev/core"
import { Form, Link, Outlet, useData } from "@hamur/adapter-qwik"
import { k78SignOut } from "#server"

export default component$(() => {
  const data = useData()
  return (
    <main>
      <h1>K78 chain</h1>
      <p>{`Data: ${JSON.stringify(data.value)}`}</p>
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
})
