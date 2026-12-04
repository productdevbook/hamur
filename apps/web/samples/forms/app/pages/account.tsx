import { useState as useSharedState } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import auth from "../middleware/auth.ts"

export const meta: PageMeta = { middleware: [auth] }

export default function Account() {
  const [user] = useSharedState<string | null>("user", null)
  return <h1>Hello, {user}</h1>
}
