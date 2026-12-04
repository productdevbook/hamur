import { Component, input } from "@angular/core"

@Component({ template: `<span class="badge" [attr.data-color]="color()"><ng-content /></span>` })
export default class Badge {
  readonly color = input<string>()
}
