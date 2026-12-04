import { Component } from "@angular/core"
import { injectError } from "@hamur/adapter-angular"

@Component({ template: `<h2>Docs not found {{ error()?.status }}</h2>` })
export default class DocsNotFound {
  readonly error = injectError()
}
