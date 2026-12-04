import { Component, input } from "@angular/core"
import { injectRoute } from "@hamur/adapter-angular"
import type { ErrorPageProps } from "hamur/app"

@Component({
  template: `<main>
    <h1>Conformance error page</h1>
    <p>{{ error().status }} {{ error().message }}</p>
    <p>Route status: {{ route().status }} mode: {{ route().renderMode }} error: {{ route().error?.status ?? "none" }}</p>
  </main>`,
})
export default class ErrorPage {
  readonly error = input.required<ErrorPageProps>()
  readonly clearError = input<() => void>()
  readonly route = injectRoute()
}
