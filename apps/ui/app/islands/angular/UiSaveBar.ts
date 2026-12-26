import { Button } from '@hamur/ui/angular/button/button'
import { Component } from '@angular/core'
import {
  SaveBar,
  SaveBarBar,
  SaveBarStatus,
  SaveBarSave,
  SaveBarDiscard,
} from '@hamur/ui/angular/save-bar/save-bar'

@Component({
  selector: 'ui-save-bar-demo',
  imports: [Button, SaveBar, SaveBarBar, SaveBarStatus, SaveBarSave, SaveBarDiscard],
  template: `
    <div class="flex w-full max-w-md flex-col gap-3">
      <button
        uiButton
        type="button"
        class="self-start"
        variant="outline"
        size="sm"
        (click)="dirty = true"
      >
        Make a change
      </button>
      <ng-container
        uiSaveBar
        [dirty]="dirty"
        [guard]="false"
        [saveAction]="finish"
        (discard)="finish()"
      >
        <div uiSaveBarBar>
          <span class="me-auto group-data-pending/save-bar:hidden group-data-failed/save-bar:hidden"
            >Unsaved changes</span
          >
          <span class="me-auto hidden group-data-pending/save-bar:block">Saving…</span>
          <span class="me-auto hidden group-data-failed/save-bar:block">Save failed</span>
          <button uiSaveBarDiscard>Discard</button>
          <button uiSaveBarSave>Save</button>
        </div>
        <div uiSaveBarStatus></div>
      </ng-container>
    </div>
  `,
})
export default class Example {
  dirty = true
  finish = () => {
    this.dirty = false
  }
}
