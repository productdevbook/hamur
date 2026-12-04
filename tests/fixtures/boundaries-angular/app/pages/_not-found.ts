import { Component } from "@angular/core"
import { injectError } from "@hamur/adapter-angular"

@Component({ template: `<h1>Page not found {{ error()?.status }}</h1>` })
export default class NotFound {
  readonly error = injectError()
}
