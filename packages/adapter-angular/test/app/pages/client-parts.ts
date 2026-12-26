import { Component } from "@angular/core"
import {
  DevOnly,
  Time,
  injectDeferred,
  injectHydrated,
  injectId,
  onPrehydrate,
  transitionName,
} from "../../../src/index.ts"

const later = <T>(value: T, ms: number) => new Promise<T>((resolve) => setTimeout(() => resolve(value), ms))

@Component({
  imports: [DevOnly, Time],
  template: `<main>
    <p *hamurDevOnly>Dev only</p>
    <time [hamurTime]="date" locale="en" timeZone="America/New_York" dateStyle="medium" id="abs"></time>
    <time [hamurTime]="old" locale="en" relative id="rel"></time>
    @if (settled.hasValue()) {
      <p>Settled: {{ settled.value() }}</p>
    } @else if (settled.error()) {
      <p>Settled error: {{ settled.error()?.message }}</p>
    } @else {
      <p>Settled pending</p>
    }
    @if (known.hasValue()) {
      <p>Known: {{ known.value() }}</p>
    }
    <p>Empty: {{ empty.hasValue() }} {{ laterEmpty.hasValue() }}</p>
    @if (failed.hasValue()) {
      <p>Failed value</p>
    } @else if (failed.error()) {
      <p>Failed: {{ failed.error()?.message }}</p>
    }
    <p>Hydrated: {{ hydrated() }}</p>
    <label [attr.for]="first">A</label><input [id]="first" />
    <label [attr.for]="second">B</label><input [id]="second" />
    <section [attr.data-hamur-p]="prehydrate">prehydrate-target</section>
    <div [style]="transition" id="vt"></div>
  </main>`,
})
export default class ClientParts {
  readonly date = "2024-03-15T14:30:00Z"
  readonly old = "2020-01-01T00:00:00Z"
  readonly settled = injectDeferred(later("late value", 20))
  readonly known = injectDeferred(5)
  readonly empty = injectDeferred(undefined)
  readonly laterEmpty = injectDeferred(Promise.resolve(undefined))
  readonly failed = injectDeferred<string>(later("x", 5).then(() => Promise.reject(new Error("deferred no"))))
  readonly hydrated = injectHydrated()
  readonly first = injectId()
  readonly second = injectId()
  readonly prehydrate = onPrehydrate((el) => {
    el.setAttribute("data-prehydrated", "yes")
  })
  readonly transition = transitionName("fade")
}
