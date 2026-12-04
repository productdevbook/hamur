import type { PageMeta } from "hamur/app"
import auth from "../middleware/auth.ts"

export const meta = {
  layout: "admin",
  middleware: [auth],
} satisfies PageMeta

export default function AdminHome() {
  return <h1>Admin</h1>
}
