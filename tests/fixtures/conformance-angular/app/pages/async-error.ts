import { Component, computed } from "@angular/core"
import { injectAsyncData } from "@hamur/adapter-angular"

@Component({
  template: `<main>
    <h1>Async error</h1>
    <p>Error: {{ failure()?.message }} ({{ failure()?.status }})</p>
  </main>`,
})
export default class AsyncError {
  private readonly data = injectAsyncData("k35", async (): Promise<string> => {
    throw new Error("k35-secret")
  })
  readonly failure = computed(() => this.data.error() as { message?: string; status?: number } | undefined)
}
