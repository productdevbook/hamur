import { Component } from '@angular/core'
import { Splitter } from '@hamur/ui-angular/splitter'

@Component({
  selector: 'splitter-nested-example',
  imports: [Splitter],
  template: `
    <div hamurSplitterRoot class="splitter splitter-tall">
      <div
        hamurSplitterPanel
        value="explorer"
        aria-label="Explorer"
        [defaultSize]="30"
        [minSize]="20"
        class="splitter-panel"
      >
        <div class="splitter-pane">
          <p class="splitter-pane-title">Explorer</p>
          <p class="muted">src</p>
        </div>
      </div>
      <div hamurSplitterSeparator class="splitter-separator"></div>
      <div hamurSplitterPanel value="workspace" [minSize]="40" class="splitter-panel">
        <div hamurSplitterRoot class="splitter-inner" orientation="vertical">
          <div
            hamurSplitterPanel
            value="editor"
            aria-label="Editor"
            [defaultSize]="65"
            [minSize]="25"
            class="splitter-panel"
          >
            <div class="splitter-pane">
              <p class="splitter-pane-title">Editor</p>
              <p class="muted">A Root inside a Panel</p>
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
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
})
export default class Example {}
