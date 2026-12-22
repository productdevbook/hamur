import { Component, DestroyRef, inject, signal } from '@angular/core'
import { LoadingOverlay } from '@hamur/ui-angular/loading-overlay'

@Component({
  selector: 'loading-overlay-refresh-example',
  imports: [LoadingOverlay],
  template: `
    <div class="loading-overlay-demo">
      <div class="loading-overlay-scroller" role="region" aria-label="Orders" tabindex="0">
        <div hamurLoadingOverlayRoot class="loading-overlay" [loading]="loading()">
          <div hamurLoadingOverlayContent class="loading-overlay-content">
            <div class="loading-overlay-buttons">
              <button type="button" class="button" (click)="refresh(100)">
                Quick refresh
              </button>
              <button type="button" class="button" (click)="refresh(2000)">
                Slow refresh
              </button>
            </div>
            <ul class="loading-overlay-orders">
              @for (order of orders; track order) {
                  <li>{{ order }}</li>
                }
            </ul>
          </div>
          <div hamurLoadingOverlayOverlay class="loading-overlay-veil-tall">
            <span class="loading-overlay-pinned">
              <span class="loading-overlay-spinner" aria-hidden="true"></span>
              Refreshing
            </span>
          </div>
        </div>
      </div>
      <p class="loading-overlay-note">Refreshes finished: {{ count() }}</p>
    </div>
  `,
})
export default class Example {
  orders = [
    'Order 1041, two loaves of rye',
    'Order 1042, a box of cinnamon buns',
    'Order 1043, one sourdough',
    'Order 1044, a birthday cake',
    'Order 1045, six croissants',
    'Order 1046, a bag of coffee',
    'Order 1047, three baguettes',
    'Order 1048, a fruit tart',
    'Order 1049, a seed loaf',
    'Order 1050, two flat breads',
  ]
  loading = signal(false)
  count = signal(0)
  private timer: ReturnType<typeof setTimeout> | undefined

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer))
  }

  refresh(duration: number) {
    clearTimeout(this.timer)
    this.loading.set(true)
    this.timer = setTimeout(() => {
      this.loading.set(false)
      this.count.update((value) => value + 1)
    }, duration)
  }
}
