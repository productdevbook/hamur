import { existsSync } from "node:fs"
import "../side-effect.ts"

export const meta = { serverOnly: true }

export default function Disk() {
  return (
    <h1>{`Disk ${existsSync(".") ? "found" : "missing"} ${(globalThis as { hamurSideEffect?: string }).hamurSideEffect}`}</h1>
  )
}
