import { Component, computed, inject } from "@angular/core"
import { injectApp, injectNavigation, injectRoute, injectRuntimeConfig } from "@hamur/adapter-angular"
import { ADAPTER_HOOK } from "../plugins/adapter.ts"

@Component({
  template: `<main>
    <p>Runtime config: {{ site }}</p>
    <p>Base URL: {{ baseURL }}</p>
    <p>Theme: {{ theme }}</p>
    <p>Navigation: {{ navigation().state }}</p>
    <p>App site: {{ appSite }}</p>
    <p>Adapter hook: {{ adapterHook }}</p>
    <p>Full path: {{ route().fullPath }}</p>
    <p>Matched: {{ matched() }}</p>
    <pre>{{ json() }}</pre>
  </main>`,
})
export default class AppInfo {
  readonly adapterHook = inject(ADAPTER_HOOK)
  readonly navigation = injectNavigation()
  readonly route = injectRoute()
  private readonly runtime = injectRuntimeConfig()
  readonly site = String(this.runtime.public.site)
  readonly baseURL = this.runtime.app.baseURL
  readonly theme = String(this.runtime.public.theme)
  readonly appSite = String(injectApp().config.public.site)
  readonly matched = computed(() =>
    this.route()
      .matched.map((match) => `${match.name}:${match.path}`)
      .join(","),
  )
  readonly json = computed(() => JSON.stringify(this.route().matched))
}
