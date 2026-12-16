import { component$ } from "@qwik.dev/core"
import { HeadScript, Link } from "@hamur/adapter-qwik"
import CopyButton from "../components/CopyButton.tsx"
import copy from "../components/copy.ts?script"

export default component$(() => (
  <main>
    <h1>Page script</h1>
    <HeadScript {...copy} />
    <CopyButton />
    <CopyButton />
    <p>
      <Link to="/about">Leave page script</Link>
    </p>
  </main>
))
