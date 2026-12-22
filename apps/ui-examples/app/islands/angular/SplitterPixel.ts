import { Component } from '@angular/core'
import { Splitter } from '@hamur/ui-angular/splitter'

@Component({
  selector: 'splitter-pixel-example',
  imports: [Splitter],
  template: `
    <div hamurSplitterRoot class="splitter splitter-resizable" step="10px" largeStep="50px">
      <div
        hamurSplitterPanel
        value="sidebar"
        aria-label="Sidebar"
        defaultSize="140px"
        minSize="100px"
        maxSize="200px"
        resizeBehavior="preserve-pixel-size"
        class="splitter-panel"
      >
        <div class="splitter-pane">
          <p class="splitter-pane-title">Sidebar</p>
          <p class="muted">100 to 200 px</p>
        </div>
      </div>
      <div hamurSplitterSeparator class="splitter-separator"></div>
      <div hamurSplitterPanel value="main" aria-label="Main" minSize="120px" class="splitter-panel">
        <div class="splitter-pane">
          <p class="splitter-pane-title">Main</p>
          <p class="muted">Resize the box from its corner: the sidebar keeps its width.</p>
        </div>
      </div>
    </div>
  `,
})
export default class Example {}
