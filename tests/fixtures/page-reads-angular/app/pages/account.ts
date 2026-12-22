import { Component } from "@angular/core"
import { injectData, read } from "@hamur/adapter-angular"
import { getMe } from "#server"

export const meta = { layout: false }

export const reads = { me: read(getMe) }

@Component({
  template: `<main>
    <h1>Account of {{ data().me.user }}</h1>
  </main>`,
})
export default class Account {
  readonly data = injectData(reads)
}
