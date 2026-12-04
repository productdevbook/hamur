import { Component, computed, input } from "@angular/core"
import type { ErrorPageProps } from "hamur/app"

@Component({
  template: `<main>
    <h1>Error page</h1>
    <p>{{ error().status }} {{ error().message }}</p>
    <p>clearError: {{ clears() }}</p>
  </main>`,
})
export default class ErrorPage {
  readonly error = input.required<ErrorPageProps>()
  readonly clearError = input<() => void>()
  readonly clears = computed(() => typeof this.clearError())
}
