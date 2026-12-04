import { Component } from "@angular/core"
import type { PageMeta } from "hamur/app"

export const meta = { pageTransition: { name: "fade", mode: "out-in" } } satisfies PageMeta

@Component({
  template: `<main>
    <h1 id="k64-fade">K64 fade</h1>
  </main>`,
})
export default class K64Fade {}
