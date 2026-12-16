import { HeadScript, Link } from "@hamur/adapter-preact"
import CopyButton from "../components/CopyButton.tsx"
import copy from "../components/copy.ts?script"

export default function PageScript() {
  return (
    <main>
      <h1>Page script</h1>
      <HeadScript {...copy} />
      <CopyButton />
      <CopyButton />
      <p>
        <Link to="/about">Leave page script</Link>
      </p>
    </main>
  )
}
