import { Component, ViewEncapsulation, signal } from "@angular/core"
import {
  Link,
  LoadingIndicator,
  Outlet,
  injectData,
  injectHead,
  injectNavigation,
  injectRoute,
} from "@hamur/adapter-angular"

@Component({
  imports: [Link, LoadingIndicator, Outlet],
  encapsulation: ViewEncapsulation.None,
  styles: [
    `
      .fade-enter-active,
      .fade-leave-active {
        transition: opacity 200ms;
      }
      .fade-enter-from,
      .fade-leave-to {
        opacity: 0;
      }
    `,
  ],
  template: `<div class="root">
    <p>App root</p>
    <p>Root data: {{ json(data()) }}</p>
    <p>Root route: {{ route().name }}</p>
    <button type="button" (click)="count.set(count() + 1)">Root count: {{ count() }}</button>
    <nav>
      <a hamurLink="/">Root home</a>
      <a hamurLink="/bare">Root bare</a>
    </nav>
    <hamur-loading-indicator />
    <p id="k66-pending">{{ navigation().pending }}</p>
    <hamur-outlet />
  </div>`,
})
export default class AppRoot {
  readonly count = signal(0)
  readonly navigation = injectNavigation()
  readonly data = injectData()
  readonly route = injectRoute()

  constructor() {
    injectHead({ title: "Root", meta: [{ name: "x", content: "root" }] })
  }

  json(value: unknown): string {
    return JSON.stringify(value)
  }
}
