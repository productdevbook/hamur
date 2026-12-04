import { Component, signal } from "@angular/core"
import { Link, injectHydrated, injectRoute } from "@hamur/adapter-angular"

@Component({
  imports: [Link],
  template: `<main>
    <h1 class="title">Hamur Angular</h1>
    <p>Route: {{ route().path }}</p>
    <button type="button" (click)="count.set(count() + 1)">Count {{ count() }}</button>
    @if (hydrated()) {
      <p>Hydrated</p>
    } @else {
      <p>Loading client</p>
    }
    <h2>Pages</h2>
    <nav>
      <a hamurLink="/about">About</a> <a hamurLink="/blog/hello">Blog post</a> <a hamurLink="/head">Head</a>
      <a hamurLink="/async">Async</a> <a hamurLink="/state">State</a> <a hamurLink="/meta">Meta</a>
      <a hamurLink="/parent">Parent</a> <a hamurLink="/parent/child">Parent child</a>
      <a hamurLink="/typed">Typed routes</a> <a hamurLink="/rules">Route rules</a> <a hamurLink="/graphql">GraphQL</a>
    </nav>
    <h2>Errors and loading</h2>
    <nav>
      <a hamurLink="/errors">Errors</a> <a hamurLink="/boundary">Boundary</a> <a hamurLink="/broken">Broken page</a>
      <a hamurLink="/slow">Slow page</a>
    </nav>
    <h2>Data and forms</h2>
    <nav><a hamurLink="/functions">Functions</a> <a hamurLink="/database">Database</a></nav>
    <h2>Rendering modes</h2>
    <nav>
      <a hamurLink="/modes/streamed">Streamed</a> <a hamurLink="/modes/spa">SPA</a>
      <a hamurLink="/modes/data-only">Data only</a> <a hamurLink="/modes/script-free">Script free</a>
      <a hamurLink="/modes/prerendered">Prerendered</a> <a hamurLink="/modes/cached">Cached</a>
      <a hamurLink="/modes/island">Island</a> <a hamurLink="/modes/server-only">Server only</a>
      <a hamurLink="/modes/server-island">Server island</a>
    </nav>
    <h2>Modules</h2>
    <nav>
      <a hamurLink="/icons">Icons</a> <a hamurLink="/image">Image</a> <a hamurLink="/fonts">Fonts</a>
      <a hamurLink="/styles">Styles</a> <a hamurLink="/seo">SEO</a> <a hamurLink="/i18n">Internationalization</a>
    </nav>
    <p>The devtools toolbar is on in dev: press Alt+Shift+D to open its panel.</p>
  </main>`,
  styles: [
    `
      .title {
        color: rebeccapurple;
      }
    `,
  ],
})
export default class Home {
  readonly count = signal(0)
  readonly route = injectRoute()
  readonly hydrated = injectHydrated()
}
