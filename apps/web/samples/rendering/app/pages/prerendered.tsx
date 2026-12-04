import type { PageMeta } from "hamur/app"

export const meta = { rules: { prerender: true } } satisfies PageMeta

export default function About() {
  return <h1>About us</h1>
}
