import { Component } from "@angular/core"
import { Link } from "@hamur/adapter-angular"
import { injectI18n } from "@hamur/i18n/angular"

@Component({
  imports: [Link],
  template: `<main>
    <h1>{{ i18n.t("title") }}</h1>
    <p>{{ i18n.t("hello", { name: "Ada" }) }}</p>
    <p>{{ i18n.t("items", { count: 3 }) }}</p>
    <p>{{ i18n.t("date") }}: {{ i18n.d(date, { dateStyle: "medium" }) }}</p>
    <nav>
      <a [hamurLink]="i18n.switchLocalePath('en')">English</a>
      <a [hamurLink]="i18n.switchLocalePath('fr')">Français</a>
    </nav>
  </main>`,
})
export default class I18n {
  readonly i18n = injectI18n()
  readonly date = Date.UTC(2026, 0, 2, 23, 30)
}
