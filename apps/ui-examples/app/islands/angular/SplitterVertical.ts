import { Component } from '@angular/core'
import { Splitter } from '@hamur/ui-angular/splitter'

@Component({
  selector: 'splitter-vertical-example',
  imports: [Splitter],
  template: `
    <div hamurSplitterRoot class="splitter splitter-tall" orientation="vertical">
      <div
        hamurSplitterPanel
        value="editor"
        aria-label="Editor"
        [defaultSize]="60"
        [minSize]="25"
        class="splitter-panel"
      >
        <div class="splitter-pane">
          <p class="splitter-pane-title">Editor</p>
          <p class="muted">The line moves with ArrowUp and ArrowDown.</p>
        </div>
      </div>
      <div hamurSplitterSeparator class="splitter-separator"></div>
      <div
        hamurSplitterPanel
        value="terminal"
        aria-label="Terminal"
        [minSize]="20"
        class="splitter-panel"
      >
        <div class="splitter-pane">
          <p class="splitter-pane-title">Terminal</p>
          <p class="muted">$ bun test</p>
        </div>
      </div>
    </div>
  `,
})
export default class Example {}
