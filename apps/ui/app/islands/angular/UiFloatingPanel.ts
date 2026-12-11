import { Component } from '@angular/core'
import { Button } from '@hamur/ui/angular/button/button'
import {
  FloatingPanel,
  FloatingPanelBody,
  FloatingPanelClose,
  FloatingPanelDescription,
  FloatingPanelDragHandle,
  FloatingPanelMaximize,
  FloatingPanelMinimize,
  FloatingPanelPopup,
  FloatingPanelPortal,
  FloatingPanelResizeHandle,
  FloatingPanelTitle,
  FloatingPanelTrigger,
} from '@hamur/ui/angular/floating-panel/floating-panel'

@Component({
  selector: 'ui-floating-panel-demo',
  imports: [
    Button,
    FloatingPanel,
    FloatingPanelBody,
    FloatingPanelClose,
    FloatingPanelDescription,
    FloatingPanelDragHandle,
    FloatingPanelMaximize,
    FloatingPanelMinimize,
    FloatingPanelPopup,
    FloatingPanelPortal,
    FloatingPanelResizeHandle,
    FloatingPanelTitle,
    FloatingPanelTrigger,
  ],
  template: `
    <ng-container uiFloatingPanel [defaultSize]="{ width: 320, height: 240 }">
      <button uiFloatingPanelTrigger uiButton variant="outline">Open layers</button>
      <ng-template uiFloatingPanelPortal>
        <div uiFloatingPanelPopup>
          <div uiFloatingPanelDragHandle>
            <h2 uiFloatingPanelTitle>Layers</h2>
            <button uiFloatingPanelMinimize></button>
            <button uiFloatingPanelMaximize></button>
            <button uiFloatingPanelClose></button>
          </div>
          <div uiFloatingPanelBody>
            <p uiFloatingPanelDescription>
              Drag the title bar or use the arrow keys to move the panel.
            </p>
          </div>
          <div uiFloatingPanelResizeHandle position="bottom-right"></div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {}
