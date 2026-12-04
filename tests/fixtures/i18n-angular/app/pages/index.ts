import { Component, computed } from "@angular/core"
import { TPipe, injectI18n } from "@hamur/i18n/angular"
import { countRender } from "../count.ts"

@Component({
  imports: [TPipe],
  template: `<main>
    <h1>{{ "home.title" | t }}</h1>
    <p>{{ i18n.t("date.label") }}: {{ i18n.d(date, format) }}</p>
    <p [innerHTML]="bold()"></p>
  </main>`,
})
export default class Home {
  protected readonly i18n = injectI18n()
  protected readonly date = Date.UTC(2026, 0, 2, 23, 30)
  protected readonly format = { dateStyle: "medium", timeStyle: "short" } as const
  protected readonly bold = computed(() =>
    this.i18n.t.rich("home.bold", { name: "Ada" }, { b: (chunks) => `<b>${chunks}</b>` }),
  )

  constructor() {
    countRender()
  }
}
