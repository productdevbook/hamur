import { Component, computed } from "@angular/core"
import { Link, injectData } from "@hamur/adapter-angular"
import k80ctx from "../middleware/k80ctx.ts"

export const meta = { middleware: [k80ctx] }

@Component({
  imports: [Link],
  template: `<main>
    <h1>K80</h1>
    <p>{{ line() }}</p>
    <p><a hamurLink="/k80?again=1">K80 again</a></p>
  </main>`,
})
export default class K80 {
  readonly data = injectData<{ user: string; greeting: string; side: string }>()
  readonly line = computed(() => {
    const value = this.data()
    return `K80 user: ${value.user} · ${value.greeting} · set on ${value.side}`
  })
}
