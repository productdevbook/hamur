import { Component } from '@angular/core'
import { Separator } from '@hamur/ui/angular/separator/separator'

@Component({
  selector: 'ui-separator-demo',
  imports: [Separator],
  template: `
    <div class="w-64 text-sm">
      <p class="font-medium">hamur</p>
      <p class="text-muted-foreground">Five frameworks, one set of parts.</p>
      <div uiSeparator class="my-3"></div>
      <div class="flex h-5 items-center gap-3">
        <span>Docs</span>
        <div uiSeparator orientation="vertical"></div>
        <span>Source</span>
        <div uiSeparator orientation="vertical"></div>
        <span>Blog</span>
      </div>
    </div>
  `,
})
export default class Example {}
