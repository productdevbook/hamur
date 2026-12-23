import { Form, Link, Outlet, useData, read } from "@hamur/adapter-preact"
import { k78SignOut, loadK78Chain } from "#server"

export const reads = { k78Chain: read(loadK78Chain) }

export default function K78Chain() {
  const { k78Chain: data } = useData(reads)
  return (
    <main>
      <h1>K78 chain</h1>
      <p>{`Data: ${JSON.stringify(data)}`}</p>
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
