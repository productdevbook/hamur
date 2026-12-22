import { Component } from "@angular/core"
import { injectRoute, injectRouter, read } from "@hamur/adapter-angular"
import { loadRouteStatusLoader } from "#server"

export const reads = { routeStatusLoader: read(loadRouteStatusLoader) }

@Component({
  template: `<main>
    <h1>Route status loader</h1>
    <p>Route status: {{ route().status }} mode: {{ route().renderMode }} error: {{ route().error?.status ?? "none" }}</p>
    <button (click)="router.navigate('/boom')">Go boom</button>
    <button (click)="router.navigate('/route-status-loader')">Go teapot</button>
  </main>`,
})
export default class RouteStatusLoader {
  readonly route = injectRoute()
  readonly router = injectRouter()
}
