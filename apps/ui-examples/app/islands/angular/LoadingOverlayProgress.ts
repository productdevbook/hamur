import { Component, DestroyRef, inject, signal } from '@angular/core'
import { LoadingOverlay } from '@hamur/ui-angular/loading-overlay'
import {
  ProgressIndicator,
  ProgressLabel,
  ProgressRoot,
  ProgressTrack,
} from '@hamur/ui-angular/progress'

@Component({
  selector: 'loading-overlay-progress-example',
  imports: [LoadingOverlay, ProgressRoot, ProgressLabel, ProgressTrack, ProgressIndicator],
  template: `
    <div class="loading-overlay-demo">
      <div hamurLoadingOverlayRoot
        class="loading-overlay"
        [loading]="loading()"
        [labels]="{ loading: 'Importing contacts' }"
      >
        <div hamurLoadingOverlayContent class="loading-overlay-content">
          <div class="loading-overlay-form">
            <p class="loading-overlay-note">contacts.csv holds 120 contacts.</p>
            <button
              type="button"
              class="button"
              (click)="start()"
            >
              Import contacts
            </button>
          </div>
        </div>
        <div hamurLoadingOverlayOverlay class="loading-overlay-veil">
          <div hamurProgressRoot class="loading-overlay-progress" [value]="done()">
            <span hamurProgressLabel>Importing</span>
            <div hamurProgressTrack class="loading-overlay-track">
              <div hamurProgressIndicator class="loading-overlay-fill"></div>
            </div>
          </div>
          <button
            type="button"
            class="button"
            (click)="finish('Import cancelled.')"
          >
            Cancel
          </button>
        </div>
      </div>
      <p class="loading-overlay-note">{{ note() }}</p>
    </div>
  `,
})
export default class Example {
  loading = signal(false)
  done = signal(0)
  note = signal('')
  private timer: ReturnType<typeof setInterval> | undefined

  constructor() {
    inject(DestroyRef).onDestroy(() => clearInterval(this.timer))
  }

  start() {
    this.done.set(0)
    this.note.set('')
    this.loading.set(true)
    this.timer = setInterval(() => {
      this.done.update((value) => value + 10)
      if (this.done() >= 100) this.finish('Imported 120 contacts.')
    }, 300)
  }

  finish(text: string) {
    clearInterval(this.timer)
    this.loading.set(false)
    this.note.set(text)
  }
}
