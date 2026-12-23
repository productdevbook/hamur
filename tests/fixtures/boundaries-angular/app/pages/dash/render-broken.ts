import { Component } from "@angular/core"
import { injectData, read } from "@hamur/adapter-angular"
import { loadRenderBroken } from "#server"

export const reads = { renderBroken: read(loadRenderBroken) }

@Component({ template: `<h1>Render page ok</h1>` })
export default class RenderBroken {
  constructor() {
    if (injectData(reads)().renderBroken.broken) throw new Error("render broke")
  }
}
