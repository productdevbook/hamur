import { Component } from "@angular/core"
import {
  Announcer,
  LoadingIndicator,
  RouteAnnouncer,
  injectAnnouncer,
  injectLoadingIndicator,
  injectRouteAnnouncer,
} from "../../../src/index.ts"

@Component({
  imports: [Announcer, LoadingIndicator, RouteAnnouncer],
  template: `<main>
    <hamur-loading-indicator color="red" />
    <hamur-route-announcer id="first" />
    <hamur-route-announcer id="second" />
    <hamur-announcer />
    <p>Bar: {{ bar.progress() }} {{ bar.isLoading() }} {{ bar.error() }}</p>
    <p>Route: {{ route.message() }}|{{ route.politeness() }}</p>
    <p>Page: {{ page.message() }}|{{ page.politeness() }}</p>
  </main>`,
})
export default class Indicators {
  readonly bar = injectLoadingIndicator()
  readonly route = injectRouteAnnouncer()
  readonly page = injectAnnouncer({ politeness: "assertive" })
}
