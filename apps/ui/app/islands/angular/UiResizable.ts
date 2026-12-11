import { Component } from '@angular/core'
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from '@hamur/ui/angular/resizable/resizable'

@Component({
  selector: 'ui-resizable-demo',
  imports: [ResizablePanelGroup, ResizablePanel, ResizableHandle],
  template: `
    <div uiResizablePanelGroup class="min-h-[200px] max-w-md rounded-lg border">
      <div uiResizablePanel value="one" aria-label="One" defaultSize="50%">
        <div class="flex h-full items-center justify-center p-6">
          <span class="font-semibold">One</span>
        </div>
      </div>
      <div uiResizableHandle withHandle></div>
      <div uiResizablePanel value="rest" aria-label="Two and three" defaultSize="50%">
        <div uiResizablePanelGroup orientation="vertical">
          <div uiResizablePanel value="two" aria-label="Two" defaultSize="25%">
            <div class="flex h-full items-center justify-center p-6">
              <span class="font-semibold">Two</span>
            </div>
          </div>
          <div uiResizableHandle></div>
          <div uiResizablePanel value="three" aria-label="Three" defaultSize="75%">
            <div class="flex h-full items-center justify-center p-6">
              <span class="font-semibold">Three</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
})
export default class Example {}
