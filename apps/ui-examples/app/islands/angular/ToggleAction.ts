import { Component, signal } from '@angular/core'
import { Toggle } from '@hamur/ui-angular/toggle'

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

@Component({
  selector: 'toggle-action-example',
  imports: [Toggle],
  template: `
    <div class="stack">
      <button
        hamurToggle
        class="toggle"
        (pressedChange)="started()"
        [pressedChangeAction]="save"
        [onActionError]="failed"
      >
        Follow
      </button>
      <p class="muted" role="status">{{ status() }}</p>
      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }
    </div>
  `,
})
export default class Example {
  status = signal('Every second save fails, so you can see the toggle go back.')
  error = signal('')
  saves = 0

  started = () => {
    this.error.set('')
    this.status.set('Saving…')
  }

  save = async () => {
    this.saves += 1
    const fails = this.saves % 2 === 0
    await wait(700)
    if (fails) throw new Error('offline')
    this.status.set('Saved')
  }

  failed = () => {
    this.status.set('Not saved')
    this.error.set('Could not save. The toggle is back to its last saved state.')
  }
}
