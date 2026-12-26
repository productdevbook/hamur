import { Component } from '@angular/core'
import { Header, HeaderRow } from '@hamur/ui/angular/header/header'

@Component({
  selector: 'ui-header-demo',
  imports: [Header, HeaderRow],
  template: `
    <div class="h-52 w-sm max-w-full overflow-y-auto rounded-xl border border-border">
      <header uiHeader>
        <div uiHeaderRow scrollPolicy="static" class="min-h-9 bg-muted py-1 text-xs">
          Autumn collection
        </div>
        <div uiHeaderRow>
          <strong>Field notes</strong>
          <a href="/ui/components">Browse</a>
        </div>
      </header>
      <div class="space-y-6 p-4 text-sm">
        <p>01 · Coastal paths</p>
        <p>02 · Wild gardens</p>
        <p>03 · Wetlands</p>
        <p>04 · Forest streams</p>
        <p>05 · Hill walks</p>
      </div>
    </div>
  `,
})
export default class Example {}
