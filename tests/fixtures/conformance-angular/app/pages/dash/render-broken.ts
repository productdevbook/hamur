import { Component } from "@angular/core"
import { injectData } from "@hamur/adapter-angular"

@Component({ template: `<h1>K61 render ok</h1>` })
export default class RenderBroken {
  constructor() {
    if (injectData<{ broken: boolean }>()().broken) throw new Error("K61 render broke")
  }
}
