import { Component } from "@angular/core"
import { injectData, read } from "@hamur/adapter-angular"
import { loadK61RenderBroken } from "#server"

export const reads = { k61RenderBroken: read(loadK61RenderBroken) }

@Component({ template: `<h1>K61 render ok</h1>` })
export default class RenderBroken {
  constructor() {
    if (injectData(reads)().k61RenderBroken.broken) throw new Error("K61 render broke")
  }
}
