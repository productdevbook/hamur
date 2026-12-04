import { Component, input } from "@angular/core"

@Component({
  template: `<div class="alert" [attr.data-type]="type()" role="note">
    <div class="alert-title"><ng-content select="[title]" /></div>
    <div class="alert-body"><ng-content /></div>
  </div>`,
})
export default class Alert {
  readonly type = input<string>()
}
