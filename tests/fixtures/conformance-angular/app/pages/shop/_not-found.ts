import { Component } from "@angular/core"
import { injectError } from "@hamur/adapter-angular"

@Component({ template: `<h2>K61 shop not found {{ error()?.status }}</h2>` })
export default class ShopNotFound {
  readonly error = injectError()
}
