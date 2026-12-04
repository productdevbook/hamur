import { existsSync } from "node:fs"
import type { PageMeta } from "hamur/app"
import "../side-effect.ts"

export const meta = { serverOnly: true } satisfies PageMeta

export default function Disk() {
  return (
    <h1>{`Disk ${existsSync(".") ? "found" : "missing"} ${(globalThis as { hamurSideEffect?: string }).hamurSideEffect}`}</h1>
  )
}
