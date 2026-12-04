import { Component } from "@angular/core"
import { Link, Outlet, injectLink } from "@hamur/adapter-angular"
import { injectI18n } from "@hamur/i18n/angular"

@Component({
  imports: [Link, Outlet],
  template: `<div>
    <nav>
      <a [attr.href]="english().href" [attr.data-hamur-prefetch]="english().attrs['data-hamur-prefetch']" [attr.aria-current]="english().attrs['aria-current']">English</a>
      <a [hamurLink]="i18n.switchLocalePath('fr')">Français</a>
      <a [hamurLink]="i18n.switchLocalePath('ar')">العربية</a>
      <a hamurLink="/about">About us</a>
    </nav>
    <hamur-outlet />
  </div>`,
})
export default class App {
  protected readonly i18n = injectI18n()
  // The Angular Link has no `locale` input: the switcher's English link names its locale through injectLink.
  protected readonly english = injectLink(() => this.i18n.switchLocalePath("en"), { locale: "en" })
}
