import { Component, computed } from "@angular/core"
import { injectFetch } from "@hamur/adapter-angular"
import { isHamurError } from "hamur/app"

@Component({
  template: `<main>
    <h1>Async 404</h1>
    <p>{{ line() }}</p>
  </main>`,
})
export default class Async404 {
  private readonly data = injectFetch("/api/k45")
  readonly line = computed(() => {
    const failure = this.data.error() as { status?: number; message?: string; data?: { reason?: string } } | undefined
    return failure
      ? `Err: ${failure.status} ${failure.message} | ${failure.data?.reason} | ${isHamurError(failure)}`
      : "Err: none"
  })
}
