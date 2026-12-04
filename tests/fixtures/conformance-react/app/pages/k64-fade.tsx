import type { PageMeta } from "hamur/app"

export const meta = { pageTransition: { name: "fade", mode: "out-in" } } satisfies PageMeta

export default function K64Fade() {
  return (
    <main>
      <h1 id="k64-fade">K64 fade</h1>
    </main>
  )
}
