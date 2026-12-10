import { afterNextRender, Component, computed, DestroyRef, inject, signal } from '@angular/core'
import { isValidHotkey, registerHotkey } from '@hamur/ui-angular/hotkeys'

@Component({
  selector: 'hotkeys-setting-example',
  template: `
    <div class="stack">
      <label class="row">
        <input #on type="checkbox" [checked]="enabled()" (change)="setEnabled(on.checked)" />
        Single-character shortcuts
      </label>
      <div class="field">
        <label for="hotkeys-help-key">Help shortcut</label>
        <input
          #field
          id="hotkeys-help-key"
          class="input"
          [value]="hotkey()"
          (input)="setHotkey(field.value)"
        />
        @if (!valid()) {
          <span class="error">Not a valid hotkey</span>
        }
      </div>
      <p class="muted">Help is {{ open() ? 'open' : 'closed' }}</p>
    </div>
  `,
})
export default class Example {
  readonly enabled = signal(true)
  readonly hotkey = signal('?')
  readonly open = signal(false)
  readonly valid = computed(() => isValidHotkey(this.hotkey()))

  private cleanup = () => {}

  constructor() {
    afterNextRender(() => this.register())
    inject(DestroyRef).onDestroy(() => this.cleanup())
  }

  setEnabled(enabled: boolean) {
    this.enabled.set(enabled)
    this.register()
  }

  setHotkey(hotkey: string) {
    this.hotkey.set(hotkey)
    this.register()
  }

  private register() {
    this.cleanup()
    this.cleanup =
      this.enabled() && this.valid()
        ? registerHotkey(this.hotkey(), () => this.open.update((value) => !value))
        : () => {}
  }
}
