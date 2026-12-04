import { Component, input } from "@angular/core"

@Component({
  template: `<pre
    [attr.data-language]="language()"
    [attr.data-filename]="filename()"
    [attr.data-highlights]="highlights()?.join(',')"
  ><ng-content /></pre>`,
})
export default class ProsePre {
  readonly language = input<string>()
  readonly filename = input<string>()
  readonly highlights = input<number[]>()
}
