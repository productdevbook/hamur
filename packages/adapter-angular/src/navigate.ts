import { Component, afterNextRender, booleanAttribute, input, type OnInit } from "@angular/core"
import { navigateTo, redirect } from "hamur/app"
import type { RouteLocation } from "hamur/app"
import type { CheckedTarget, NavigateOptions } from "hamur/adapter"

/** Navigates to `to` once after mount; during SSR it throws the redirect `navigateTo` throws there. */
@Component({ selector: "hamur-navigate", template: "" })
export class Navigate<T extends string = string> implements OnInit {
  readonly to = input.required<CheckedTarget<T, false> | RouteLocation>()
  readonly replace = input(false, { transform: booleanAttribute })
  /** Navigation state kept in the history entry; the target reads it as `useRoute().state`. A first request is answered with a 302, which carries none. */
  readonly state = input<NavigateOptions["state"]>()

  constructor() {
    afterNextRender(
      () =>
        void navigateTo<string>(this.to() as string | RouteLocation, { replace: this.replace(), state: this.state() }),
    )
  }

  ngOnInit(): void {
    if (typeof window === "undefined") throw redirect<string>(this.to() as string | RouteLocation)
  }
}
