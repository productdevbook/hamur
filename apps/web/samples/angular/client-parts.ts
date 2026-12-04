import { Component, signal } from "@angular/core"

@Component({ selector: "app-map", template: `<div class="map">Map</div>` })
class MapView {}

@Component({
  selector: "app-comments",
  template: `<button type="button" (click)="count.set(count() + 1)">{{ count() }} comments</button>`,
})
class Comments {
  readonly count = signal(0)
}

@Component({
  imports: [MapView, Comments],
  template: `<main>
    @defer (on immediate) {
      <app-map />
    } @placeholder {
      <p>Loading the map</p>
    }
    @defer (hydrate on viewport) {
      <app-comments />
    }
  </main>`,
})
export default class Place {}
