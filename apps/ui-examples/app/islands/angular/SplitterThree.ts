import { Component } from '@angular/core'
import { Splitter } from '@hamur/ui-angular/splitter'

@Component({
  selector: 'splitter-three-example',
  imports: [Splitter],
  template: `
    <div hamurSplitterRoot class="splitter">
      <div
        hamurSplitterPanel
        value="inbox"
        aria-labelledby="splitter-three-inbox"
        [defaultSize]="25"
        [minSize]="20"
        [maxSize]="40"
        class="splitter-panel"
      >
        <div class="splitter-pane">
          <h3 id="splitter-three-inbox" class="splitter-pane-title">Inbox</h3>
          <p class="muted">20% to 40%</p>
        </div>
      </div>
      <div hamurSplitterSeparator class="splitter-separator"></div>
      <div
        hamurSplitterPanel
        value="message"
        aria-labelledby="splitter-three-message"
        [minSize]="30"
        class="splitter-panel"
      >
        <div class="splitter-pane">
          <h3 id="splitter-three-message" class="splitter-pane-title">Message</h3>
          <p class="muted">At least 30%</p>
        </div>
      </div>
      <div hamurSplitterSeparator class="splitter-separator"></div>
      <div
        hamurSplitterPanel
        value="details"
        aria-labelledby="splitter-three-details"
        [defaultSize]="25"
        [minSize]="15"
        [maxSize]="30"
        class="splitter-panel"
      >
        <div class="splitter-pane">
          <h3 id="splitter-three-details" class="splitter-pane-title">Details</h3>
          <p class="muted">15% to 30%</p>
        </div>
      </div>
    </div>
  `,
})
export default class Example {}
