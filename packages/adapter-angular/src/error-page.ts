import { Component, Directive, inject, input } from "@angular/core"
import type { ErrorPageProps } from "hamur/app"
import { HAMUR_HREF } from "./context.ts"

@Directive({ selector: "a[home]", host: { "[attr.href]": "href" } })
class Home {
  readonly href = inject(HAMUR_HREF)("/")
}

@Component({
  imports: [Home],
  template: `<main style="font-family: system-ui, sans-serif; text-align: center; padding: 4rem 1rem">
    <h1 style="font-size: 4rem; margin: 0">{{ error().status }}</h1>
    <p>{{ error().message }}</p>
    @if (error().stack) {
      <pre>{{ error().stack }}</pre>
    }
    <a home>Back home</a>
  </main>`,
})
export default class DefaultErrorPage {
  readonly error = input.required<ErrorPageProps>()
  readonly clearError = input<() => void>()
}
