import { Component, input } from "@angular/core"
import type { ErrorPageProps } from "hamur/app"
import { injectI18n } from "@hamur/i18n/angular"

@Component({
  template: `<main>
    <h1>{{ error().status === 404 ? i18n.t("error.notFound") : i18n.t("error.failed") }}</h1>
    <p>Status: {{ error().status }}</p>
  </main>`,
})
export default class ErrorPage {
  readonly error = input.required<ErrorPageProps>()
  readonly clearError = input<() => void>()
  protected readonly i18n = injectI18n()
}
