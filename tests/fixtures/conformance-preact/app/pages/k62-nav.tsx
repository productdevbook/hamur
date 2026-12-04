import { Link } from "@hamur/adapter-preact"

export default function K62Nav() {
  return (
    <main>
      <h1>K62 nav</h1>
      <p>
        <Link to="/settings">K62 settings</Link>
      </p>
      <p>
        <Link to="/profile">K62 profile</Link>
      </p>
      <p>
        <Link to="/k62-report">K62 report</Link>
      </p>
      <p>
        <Link to="/k62-plain">K62 plain</Link>
      </p>
      <p>
        <Link to="/settings/print">K62 print</Link>
      </p>
    </main>
  )
}
