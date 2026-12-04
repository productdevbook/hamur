import { Form, Link } from "@hamur/adapter-preact"
import { k78SignIn, k78SignOut } from "#server"

export default function K78() {
  return (
    <main>
      <h1>K78</h1>
      <p>
        <Link to="/k78-list/page">List page</Link>
      </p>
      <p>
        <Link to="/k78-listgo/page">List redirect page</Link>
      </p>
      <p>
        <Link to="/k78-route">Route page</Link>
      </p>
      <p>
        <Link to="/k78-route401">Route 401 page</Link>
      </p>
      <p>
        <Link to="/k78-load">Load page</Link>
      </p>
      <p>
        <Link to="/k78-loadgo">Load redirect page</Link>
      </p>
      <p>
        <Link to="/k78-chain/a">Chain a</Link>
      </p>
      <Form action={k78SignIn}>
        <button>Sign in</button>
      </Form>
      <Form action={k78SignOut}>
        <button>Sign out</button>
      </Form>
    </main>
  )
}
