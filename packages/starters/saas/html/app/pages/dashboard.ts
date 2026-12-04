import { useData, useHead } from "@hamur/adapter-html"
import type { PageMeta } from "hamur/app"
import { escapeHtml } from "../../shared/html.ts"
import { auth } from "@hamur/auth/route-middleware"

export const meta = { middleware: [auth] } satisfies PageMeta

export default function Dashboard(): string {
  const account = useData<{ name: string; email: string; plan: string }>()
  useHead({ title: "Dashboard" })
  return `<main>
  <h1>Dashboard</h1>
  <p>Signed in as ${escapeHtml(account.name)} (${escapeHtml(account.email)}), on the ${escapeHtml(account.plan)} plan.</p>
</main>`
}
