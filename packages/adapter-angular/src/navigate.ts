import { Component, afterNextRender, booleanAttribute, input, type OnInit } from "@angular/core"
import { navigateTo, redirect } from "hamur/app"
import type { RouteLocation } from "hamur/app"
import type { CheckedTarget } from "hamur/adapter"

/** Navigates to `to` once after mount; during SSR it throws the redirect `navigateTo` throws there. */
@Component({ selector: "hamur-navigate", template: "" })
export class Navigate<T extends string = string> implements OnInit {
  readonly to = input.required<CheckedTarget<T, false> | RouteLocation>()
  readonly replace = input(false, { transform: booleanAttribute })

  constructor() {
    afterNextRender(() => void navigateTo<string>(this.to() as string | RouteLocation, { replace: this.replace() }))
  }

  ngOnInit(): void {
    if (typeof window === "undefined") throw redirect<string>(this.to() as string | RouteLocation)
  }
}
