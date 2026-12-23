import { Component } from "@angular/core"
import { loadK66Brief } from "#server"
import { read } from "@hamur/adapter-angular"

export const reads = { k66Brief: read(loadK66Brief) }

@Component({
  template: `<main>
    <h1 id="k66-brief">K66 brief</h1>
  </main>`,
})
export default class K66Brief {}
