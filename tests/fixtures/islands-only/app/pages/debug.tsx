import { Island } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import type { IslandComponent } from "hamur/adapter"
import Clock from "#app/islands/html/Clock"

export const meta = { hydrate: "islands" } satisfies PageMeta

const byName = (modules: Record<string, IslandComponent>) =>
  Object.fromEntries(Object.entries(modules).map(([path, module]) => [path.replace(/^.*\/|\.tsx$/g, ""), module]))

const tickers = byName(import.meta.glob("../islands/solid/Tick*.tsx", { eager: true, import: "default" }))
const mode = new Date(0).getTime() > 0 ? "only" : "load"

export default function DebugPage() {
  return (
    <main>
      <h1>Debug</h1>
      <Island component={tickers.Ticker!} props={{ start: 1 }} on="only" />
      <Island component={Clock} props={{ start: 2 }} on={mode} />
    </main>
  )
}
