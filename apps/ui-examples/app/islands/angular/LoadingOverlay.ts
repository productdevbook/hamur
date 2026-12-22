import { Component, DestroyRef, inject, signal } from '@angular/core'
import { LoadingOverlay } from '@hamur/ui-angular/loading-overlay'

@Component({
  selector: 'loading-overlay-example',
  imports: [LoadingOverlay],
  template: `
    <div class="loading-overlay-demo">
      <div hamurLoadingOverlayRoot
        class="loading-overlay"
        [loading]="loading()"
        (blockedChange)="handleBlockedChange($event)"
      >
        <div hamurLoadingOverlayContent class="loading-overlay-content">
          <form class="loading-overlay-form" aria-label="Delivery address" (submit)="save($event)">
            <label class="loading-overlay-field">
              Name
              <input class="input" name="name" value="Ada Lovelace" />
            </label>
            <label class="loading-overlay-field">
              City
              <input class="input" name="city" value="London" />
            </label>
            <button type="submit" class="button">
              Save
            </button>
          </form>
        </div>
        <div hamurLoadingOverlayOverlay class="loading-overlay-veil">
          <span class="loading-overlay-spinner" aria-hidden="true"></span>
          Saving
        </div>
      </div>
      <p class="loading-overlay-note">{{ note() }}</p>
    </div>
  `,
})
export default class Example {
  loading = signal(false)
  note = signal('')
  private timer: ReturnType<typeof setTimeout> | undefined

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer))
  }

  save(event: Event) {
    event.preventDefault()
    this.note.set('')
    this.loading.set(true)
    this.timer = setTimeout(() => this.loading.set(false), 2000)
  }

  handleBlockedChange({ value: blocked }: { value: boolean }) {
    if (!blocked) this.note.set('Address saved.')
  }
}
