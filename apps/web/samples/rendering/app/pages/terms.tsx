import type { PageMeta } from "hamur/app"

export const meta = { serverOnly: true } satisfies PageMeta

export default function Terms() {
  return (
    <article>
      <h1>Terms</h1>
      <p>This page is rendered on the server and never hydrated.</p>
    </article>
  )
}
