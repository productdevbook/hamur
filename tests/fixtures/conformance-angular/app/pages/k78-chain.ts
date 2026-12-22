import { Component, computed } from "@angular/core"
import { Form, Link, Outlet, injectData, read } from "@hamur/adapter-angular"
import { k78SignOut, loadK78Chain } from "#server"

export const reads = { k78Chain: read(loadK78Chain) }

@Component({
  imports: [Form, Link, Outlet],
  template: `<main>
    <h1>K78 chain</h1>
    <p>Data: {{ json(data()) }}</p>
    <p><a hamurLink="/k78-chain/a">Chain a</a></p>
    <p><a hamurLink="/k78-chain/b">Chain b</a></p>
    <p><a hamurLink="/k78">K78 hub</a></p>
    <form [hamurForm]="k78SignOut"><button>Sign out</button></form>
    <hamur-outlet />
  </main>`,
})
export default class K78Chain {
  readonly k78SignOut = k78SignOut
  private readonly loaded = injectData(reads)
  readonly data = computed(() => this.loaded().k78Chain)

  json(value: unknown): string {
    return JSON.stringify(value)
  }
}
