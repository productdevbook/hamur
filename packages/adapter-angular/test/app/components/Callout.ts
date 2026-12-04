import { Component, input } from "@angular/core"

@Component({
  selector: "app-callout",
  template: `<aside [attr.data-tone]="tone()"><ng-content /><footer><ng-content select="[footer]" /></footer></aside>`,
})
export class Callout {
  readonly tone = input("info")
}
