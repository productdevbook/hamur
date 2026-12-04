import { Component } from "@angular/core"
import { injectData } from "@hamur/adapter-angular"

@Component({ template: `<h1>Render page ok</h1>` })
export default class RenderBroken {
  constructor() {
    if (injectData<{ broken: boolean }>()().broken) throw new Error("render broke")
  }
}
