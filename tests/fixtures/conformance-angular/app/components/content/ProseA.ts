import { Component, input } from "@angular/core"
import { Link } from "@hamur/adapter-angular"

@Component({
  imports: [Link],
  template: `<a [hamurLink]="href()" data-prose-a=""><ng-content /></a>`,
})
export default class ProseA {
  readonly href = input("#")
}
