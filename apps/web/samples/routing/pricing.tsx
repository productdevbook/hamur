import type { PageMeta } from "hamur/app"

export const meta = {
  path: "/pricing",
  alias: ["/plans", "/prices"],
} satisfies PageMeta

export default function Pricing() {
  return <h1>Pricing</h1>
}
