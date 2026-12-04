import { Component, input } from "@angular/core"
import type { ErrorPageProps } from "hamur/app"
import { injectError } from "../../../src/index.ts"

@Component({
  template: `<aside>
    <h2>Route error {{ error()?.status }}</h2>
    <p>Message: {{ error()?.message }}</p>
    <p>Input: {{ props().status }} {{ props().message }}</p>
    <button type="button" (click)="clearError()?.()">Retry</button>
  </aside>`,
})
export default class Caught {
  readonly error = injectError()
  readonly props = input.required<ErrorPageProps>({ alias: "error" })
  readonly clearError = input<() => void>()
}
