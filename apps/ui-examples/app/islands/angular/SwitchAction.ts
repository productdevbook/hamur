import { Component, signal } from '@angular/core'
import { Switch } from '@hamur/ui-angular/switch'

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

@Component({
  selector: 'switch-action-example',
  imports: [Switch],
  template: `
    <div class="stack">
      <label class="row">
        <span
          hamurSwitchRoot
          aria-label="Email alerts"
          class="switch"
          [defaultChecked]="true"
          (checkedChange)="started('Email alerts')"
          [checkedChangeAction]="saveEmail"
          [onActionError]="emailFailed"
        >
          <span hamurSwitchThumb class="thumb"></span>
        </span>
        Email alerts
      </label>
      <label class="row">
        <span
          hamurSwitchRoot
          aria-label="SMS alerts"
          class="switch"
          (checkedChange)="started('SMS alerts')"
          [checkedChangeAction]="saveSms"
          [onActionError]="smsFailed"
        >
          <span hamurSwitchThumb class="thumb"></span>
        </span>
        SMS alerts
      </label>
      <p class="muted" role="status">{{ status() }}</p>
      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }
    </div>
  `,
})
export default class Example {
  status = signal('Email alerts save. SMS alerts fail, so the switch goes back.')
  error = signal('')

  saveEmail = () => this.save('Email alerts', false)
  saveSms = () => this.save('SMS alerts', true)
  emailFailed = () => this.failed('Email alerts')
  smsFailed = () => this.failed('SMS alerts')

  started(label: string) {
    this.error.set('')
    this.status.set(`Saving ${label}…`)
  }

  async save(label: string, fails: boolean) {
    await wait(700)
    if (fails) throw new Error('offline')
    this.status.set(`${label} saved`)
  }

  failed(label: string) {
    this.status.set(`${label} not saved`)
    this.error.set(`Could not save ${label}. The switch is back to its last saved value.`)
  }
}
