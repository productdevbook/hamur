import { Component, inject, signal } from "@angular/core"
import { LazyCounter } from "../components/LazyCounter.ts"
import { LazyNever } from "../components/LazyNever.ts"
import { HYDRATED_CALLS } from "../hydrated-calls.ts"

@Component({
  imports: [LazyCounter, LazyNever],
  providers: [
    {
      provide: HYDRATED_CALLS,
      useFactory: () => {
        const page = inject(LazyHydration)
        return () => page.calls.update((count) => count + 1)
      },
    },
  ],
  template: `<main>
    <h1>Lazy hydration</h1>
    <p>hydrated-calls: {{ calls() }}</p>
    @defer (hydrate on hover; hydrate on interaction) {
      <lazy-counter [start]="2" />
    }
    @defer (hydrate never) {
      <lazy-never />
    }
  </main>`,
})
export default class LazyHydration {
  readonly calls = signal(0)
}
