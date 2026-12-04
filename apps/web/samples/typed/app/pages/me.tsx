import { useData } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import type { Route } from "./+types/me"
import auth from "../middleware/auth.ts"

export const meta = { layout: "admin", middleware: [auth], title: "Me" } satisfies PageMeta

export default function Me() {
  return <h1>{useData<Route.Name>().name}</h1>
}
