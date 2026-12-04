import { Component } from "@angular/core"
import { injectAsyncData, injectFetch } from "@hamur/adapter-angular"
import { statusText } from "../async-status.ts"

@Component({
  template: `<main>
    <h1>Pending</h1>
    <p>Slow: {{ status(slow.status()) }} pending={{ slow.isLoading() }}</p>
    <p>Fail: {{ status(fail.status()) }} pending={{ fail.isLoading() }}</p>
    <button (click)="slow.refresh()">Refresh slow</button>
    <button (click)="slow.clear()">Clear slow</button>
  </main>`,
})
export default class Pending {
  readonly slow = injectFetch<{ v: string }>("/api/slow", { key: "pending-slow", lazy: true })
  readonly fail = injectAsyncData<string>(
    "pending-fail",
    async () => {
      await new Promise((resolve) => setTimeout(resolve, 100))
      throw new Error("nope")
    },
    { server: false },
  )
  readonly status = statusText
}
