import { read, useData } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import { getMe } from "#server"
import auth from "../middleware/auth.ts"
import canRead from "../middleware/can-read.ts"

export const meta = { layout: "admin", middleware: [auth, canRead], title: "Me" } satisfies PageMeta
export const reads = { me: read(getMe) }

export default function Me() {
  const { me } = useData(reads)
  return <h1>{me.name}</h1>
}
