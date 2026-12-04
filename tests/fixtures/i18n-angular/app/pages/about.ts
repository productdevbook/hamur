import { Component } from "@angular/core"
import { TPipe, injectI18n } from "@hamur/i18n/angular"
import { countRender } from "../count.ts"

@Component({
  imports: [TPipe],
  template: `<main>
    <h1>{{ "about.title" | t }}</h1>
    <p>{{ i18n.t("date.label") }}: {{ i18n.d(date, format) }}</p>
  </main>`,
})
export default class About {
  protected readonly i18n = injectI18n()
  protected readonly date = Date.UTC(2026, 0, 2, 23, 30)
  protected readonly format = { dateStyle: "medium", timeStyle: "short" } as const

  constructor() {
    countRender()
  }
}
