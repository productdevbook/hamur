import { Component, computed } from "@angular/core"
import { injectHead, injectMatches } from "@hamur/adapter-angular"

@Component({ template: `<p>Drawing {{ title() }}</p>` })
export default class ChartPending {
  private readonly matches = injectMatches()
  readonly title = computed(() => this.matches().at(-1)?.data?.post.title)

  constructor() {
    injectHead(() => ({ title: this.title() }))
  }
}
