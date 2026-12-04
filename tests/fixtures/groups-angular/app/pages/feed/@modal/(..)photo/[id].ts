import { Component } from "@angular/core"
import { injectRoute } from "@hamur/adapter-angular"

@Component({ template: `<div id="photo-modal">Photo modal {{ route().params["id"] }}</div>` })
export default class PhotoModal {
  readonly route = injectRoute()
}
