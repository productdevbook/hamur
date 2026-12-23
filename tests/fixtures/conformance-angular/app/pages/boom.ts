import { Component } from "@angular/core"
import { loadBoom } from "#server"
import { read } from "@hamur/adapter-angular"

export const reads = { boom: read(loadBoom) }

@Component({
  template: `<main>
    <h1>Boom</h1>
  </main>`,
})
export default class Boom {}
