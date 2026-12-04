import { Component } from "@angular/core"
import { Link, Outlet } from "@hamur/adapter-angular"
import { injectI18n } from "@hamur/i18n/angular"

@Component({
  imports: [Link, Outlet],
  template: `<div>
    <nav>
      <a [hamurLink]="i18n.localePath('/about')">About</a>
      @for (locale of i18n.locale().locales; track locale.code) {
        <a
          [hamurLink]="i18n.switchLocalePath(locale.code)"
          [attr.aria-current]="locale.code === i18n.locale().code ? 'true' : null"
          >{{ locale.name }}</a
        >
      }
    </nav>
    <hamur-outlet />
  </div>`,
})
export default class App {
  readonly i18n = injectI18n()
}
