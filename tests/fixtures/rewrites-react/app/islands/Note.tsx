import { useEffect, useState } from "react"
import { Form, Link } from "@hamur/adapter-react"

export default function Note() {
  const [live, setLive] = useState(false)
  useEffect(() => setLive(true), [])
  return (
    <section>
      <Link to="/tenants/acme/a">Acme a</Link>
      <Form>
        <button type="submit">Send</button>
      </Form>
      {live ? (
        <Link to="/tenants/acme/note" id="live">
          Live note
        </Link>
      ) : null}
    </section>
  )
}
