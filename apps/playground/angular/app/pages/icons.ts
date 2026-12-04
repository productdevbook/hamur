import { Component } from "@angular/core"
import { Icon } from "@hamur/icon/angular"

@Component({
  imports: [Icon],
  template: `<main>
    <h1>Icons</h1>
    <p><hamur-icon name="brand:logo" title="Logo" [size]="32" /> <hamur-icon name="brand:star" [size]="32" /></p>
    <p>
      <hamur-icon name="i-brand-logo" mode="css" [size]="32" /> <hamur-icon name="brand:star" mode="css" [size]="32" />
    </p>
  </main>`,
})
export default class Icons {}
