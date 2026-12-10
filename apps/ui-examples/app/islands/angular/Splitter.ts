import { Component } from '@angular/core'
import { Splitter } from '@hamur/ui-angular/splitter'

@Component({
  selector: 'splitter-example',
  imports: [Splitter],
  template: `
    <div hamurSplitterRoot class="splitter">
      <div
        hamurSplitterPanel
        value="files"
        aria-label="Files"
        [defaultSize]="35"
        [minSize]="20"
        class="splitter-panel"
      >
        <div class="splitter-pane">
          <p class="splitter-pane-title">Files</p>
          <p class="muted">index.ts</p>
          <p class="muted">styles.css</p>
        </div>
      </div>
      <div hamurSplitterSeparator class="splitter-separator"></div>
      <div
        hamurSplitterPanel
        value="editor"
        aria-label="Editor"
        [minSize]="30"
        class="splitter-panel"
      >
        <div class="splitter-pane">
          <p class="splitter-pane-title">Editor</p>
          <p class="muted">Drag the line, or focus it and press the arrow keys.</p>
        </div>
      </div>
    </div>
  `,
})
export default class Example {}
