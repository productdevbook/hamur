import { Component } from "@angular/core"
import { injectRequestHeader, injectRequestHeaders, injectRequestURL, injectState } from "@hamur/adapter-angular"

@Component({
  template: `<main>
    <h1>Request</h1>
    <p>Host: {{ url.host }}</p>
    <p>Language: {{ language() }}</p>
  </main>`,
})
export default class RequestPage {
  readonly url = injectRequestURL()
  private readonly accept = injectRequestHeader("accept-language")
  readonly language = injectState("request-language", () => this.accept ?? "none")

  constructor() {
    injectRequestHeaders(["cookie", "authorization"])
  }
}
