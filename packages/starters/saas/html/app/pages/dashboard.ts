import { useAsyncData, useHead } from "@hamur/adapter-html"
import type { PageMeta } from "hamur/app"
import { dashboard } from "#server"
import { escapeHtml } from "../../shared/html.ts"
import { auth } from "@hamur/auth/route-middleware"

export const meta = { middleware: [auth] } satisfies PageMeta

export default function Dashboard(): string {
  const { data: account, error } = useAsyncData(dashboard)
  useHead({ title: "Dashboard" })
  if (error) throw error
  if (!account) return ""
  return `<main>
  <h1>Dashboard</h1>
  <p>Signed in as ${escapeHtml(account.name)} (${escapeHtml(account.email)}), on the ${escapeHtml(account.plan)} plan.</p>
</main>`
}
