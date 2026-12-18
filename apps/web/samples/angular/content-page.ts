import { Component } from "@angular/core"
import { ContentRenderer, injectContentPage } from "@hamur/content/angular"

@Component({
  imports: [ContentRenderer],
  template: `@if (page(); as entry) {
    <hamur-content [value]="entry" />
  }`,
})
export default class Page {
  protected readonly page = injectContentPage("docs")
}
