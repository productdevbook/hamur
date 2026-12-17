import { Component } from '@angular/core'
import { Button } from '@hamur/ui/angular/button/button'
import {
  Popconfirm,
  PopconfirmArrow,
  PopconfirmCancel,
  PopconfirmConfirm,
  PopconfirmDescription,
  PopconfirmFooter,
  PopconfirmHeader,
  PopconfirmPopup,
  PopconfirmPortal,
  PopconfirmPositioner,
  PopconfirmTitle,
  PopconfirmTrigger,
} from '@hamur/ui/angular/popconfirm/popconfirm'

@Component({
  selector: 'ui-popconfirm-demo',
  imports: [
    Button,
    Popconfirm,
    PopconfirmArrow,
    PopconfirmCancel,
    PopconfirmConfirm,
    PopconfirmDescription,
    PopconfirmFooter,
    PopconfirmHeader,
    PopconfirmPopup,
    PopconfirmPortal,
    PopconfirmPositioner,
    PopconfirmTitle,
    PopconfirmTrigger,
  ],
  template: `
    <ng-container uiPopconfirm>
      <button uiPopconfirmTrigger uiButton variant="outline">Delete project</button>
      <ng-template uiPopconfirmPortal>
        <div uiPopconfirmPositioner>
          <div uiPopconfirmPopup>
            <div uiPopconfirmArrow></div>
            <div uiPopconfirmHeader>
              <h2 uiPopconfirmTitle>Delete this project?</h2>
              <p uiPopconfirmDescription>
                Its files and history are removed for everyone on the team.
              </p>
            </div>
            <div uiPopconfirmFooter>
              <button uiPopconfirmCancel>Cancel</button>
              <button uiPopconfirmConfirm variant="destructive">Delete</button>
            </div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {}
