import { Component, type AfterViewChecked } from "@angular/core"
import {
  injectBlocker,
  injectPreventNavigate,
  onAfterNavigate,
  onBeforeNavigate,
  onBeforeRouteLeave,
  onBeforeRouteUpdate,
  onNavigate,
} from "../../../src/index.ts"

export const probe: { calls: string[]; during?: unknown; read?: () => unknown; run?: () => void } = { calls: [] }

@Component({ template: `<p>Registrations</p>` })
export default class Registrations implements AfterViewChecked {
  constructor() {
    const { calls } = probe
    onBeforeNavigate(() => void calls.push("before"))
    onNavigate(() => void calls.push("navigate"))
    onAfterNavigate(() => void calls.push("after"))
    onBeforeRouteLeave(() => void calls.push("leave"))
    onBeforeRouteUpdate(() => void calls.push("update"))
    injectPreventNavigate(() => (calls.push("prevent"), false))
    injectBlocker(() => (calls.push("blocker"), false))
  }

  ngAfterViewChecked(): void {
    if (probe.during !== undefined) return
    probe.during = probe.read?.()
    probe.run?.()
  }
}
