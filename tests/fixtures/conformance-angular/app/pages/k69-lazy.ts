import { Component, inject, signal } from "@angular/core"
import { LazyCounter } from "../components/LazyCounter.ts"
import { LazyData } from "../components/LazyData.ts"
import { LazyNever } from "../components/LazyNever.ts"
import { HYDRATED_CALLS } from "../hydrated-calls.ts"

@Component({
  imports: [LazyCounter, LazyNever, LazyData],
  providers: [
    {
      provide: HYDRATED_CALLS,
      useFactory: () => {
        const page = inject(K69Lazy)
        return () => page.calls.update((count) => count + 1)
      },
    },
  ],
  template: `<main>
    <h1>K69 lazy</h1>
    <p>hydrated-calls: {{ calls() }}</p>
    <div style="height: 3000px"></div>
    @defer (hydrate on viewport) {
      <lazy-counter [start]="2" />
    }
    @defer (hydrate never) {
      <lazy-never />
    }
    @defer (hydrate never) {
      <lazy-data />
    }
  </main>`,
})
export default class K69Lazy {
  readonly calls = signal(0)
}
