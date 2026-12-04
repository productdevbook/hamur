import { Component } from "@angular/core"
import { injectRoute } from "@hamur/adapter-angular"

@Component({ template: `<h1>Photo {{ route().params["id"] }}</h1>` })
export default class Photo {
  readonly route = injectRoute()
}
