import type { PageMeta } from "hamur/app"

export const meta = { rules: { prerender: true } } satisfies PageMeta

export default function Pricing() {
  return <h1>Pricing</h1>
}
