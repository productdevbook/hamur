import { Component, input } from "@angular/core"
import { injectLink } from "@hamur/adapter-angular"

@Component({
  selector: "my-button-link",
  template: `<div>
    <p>
      <a
        [attr.href]="link().attrs['href']"
        [attr.aria-current]="link().attrs['aria-current']"
        [attr.data-hamur-prefetch]="link().attrs['data-hamur-prefetch']"
        [attr.data-hamur-pending-class]="link().attrs['data-hamur-pending-class']"
        >{{ label() }}</a
      >
    </p>
    <p>
      <button type="button" (click)="link().navigate($event)">{{ label() }} button</button>
    </p>
  </div>`,
})
export default class MyButtonLink {
  readonly to = input.required<string>()
  readonly label = input.required<string>()
  readonly link = injectLink(() => this.to())
}
