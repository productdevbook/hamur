import { Component, computed, signal } from '@angular/core'
import { AlertDialog, type AlertDialogOpenChangeEvent } from '@hamur/ui-angular/alert-dialog'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'
import { SaveBar, type SaveBarRootActions } from '@hamur/ui-angular/save-bar'

@Component({
  selector: 'save-bar-leave-example',
  imports: [AlertDialog, Form, Field, SaveBar],
  template: `
    <div class="save-bar-demo">
      <div class="save-bar-frame" role="region" aria-label="Settings with two views" tabindex="0">
        <nav class="save-bar-views" aria-label="Settings">
          @for (target of views; track target.id) {
            <a
              class="save-bar-view"
              [href]="'#save-bar-' + target.id"
              [attr.aria-current]="view() === target.id ? 'page' : null"
              (click)="go($event, target.id)"
              >{{ target.label }}</a
            >
          }
        </nav>
        <div class="save-bar-forms">
          @if (view() === 'account') {
            <form hamurForm id="save-bar-leave" class="stack" [submitAction]="save">
              <div hamurFieldRoot name="name" class="field">
                <label hamurFieldLabel>Display name</label>
                <input hamurFieldControl class="input" required defaultValue="Ada" />
                <div hamurFieldError class="error"></div>
              </div>
            </form>
          } @else {
            <p class="muted">You are on the free plan.</p>
          }
        </div>
        <ng-container hamurSaveBarRoot [forms]="forms()" [actionsRef]="saveBar">
          <div hamurSaveBarStatus></div>
          <div hamurSaveBarBar class="save-bar">
            <p class="save-bar-message">Unsaved changes</p>
            <button hamurSaveBarDiscard class="button">Discard</button>
            <button hamurSaveBarSave class="button save-bar-primary">Save</button>
          </div>
        </ng-container>
      </div>
      <ng-container
        hamurAlertDialogRoot
        [open]="next() !== null"
        (openChange)="handleOpenChange($event)"
      >
        <ng-template hamurAlertDialogPortal>
          <div hamurAlertDialogBackdrop class="save-bar-backdrop"></div>
          <div hamurAlertDialogPopup class="save-bar-dialog">
            <h2 hamurAlertDialogTitle class="save-bar-dialog-title">Leave without saving?</h2>
            <p hamurAlertDialogDescription class="muted">
              Your changes to this page are not saved.
            </p>
            <div class="save-bar-choices">
              <button hamurAlertDialogClose class="button">Stay</button>
              <button type="button" class="button danger" (click)="discardAndLeave()">
                Discard and leave
              </button>
              <button type="button" class="button" (click)="saveAndLeave()">Save and leave</button>
            </div>
          </div>
        </ng-template>
      </ng-container>
    </div>
  `,
})
export default class Example {
  readonly views = [
    { id: 'account', label: 'Account' },
    { id: 'plan', label: 'Plan' },
  ]
  view = signal('account')
  next = signal<string | null>(null)
  forms = computed(() => (this.view() === 'account' ? ['save-bar-leave'] : []))
  saveBar: { current: SaveBarRootActions | null } = { current: null }
  save = () => new Promise<void>((resolve) => setTimeout(resolve, 800))

  go(event: Event, target: string) {
    event.preventDefault()
    if (this.saveBar.current?.isDirty()) {
      this.next.set(target)
    } else {
      this.view.set(target)
    }
  }

  handleOpenChange({ open }: AlertDialogOpenChangeEvent) {
    if (!open) this.next.set(null)
  }

  leave() {
    const target = this.next()
    if (target) this.view.set(target)
    this.next.set(null)
  }

  discardAndLeave() {
    this.saveBar.current?.discard()
    this.leave()
  }

  async saveAndLeave() {
    if (await this.saveBar.current?.save()) this.leave()
    else this.next.set(null)
  }
}
