import type { EarlyTaps, HeldTap } from "./early-taps.ts"

const TOGGLE = /^(checkbox|radio)$/
// Menus of several libraries open on the press, not on the click.
const PRESS = ["pointerdown", "mousedown", "pointerup", "mouseup"]

/** One entry for each toggle, for each run of typing and for the first click on an element: a second one is the visitor trying again. */
function meant(taps: HeldTap[]): HeldTap[] {
  const out: HeldTap[] = []
  for (const tap of taps) {
    const [target, { type }, value] = tap
    const last = out.at(-1)
    if (value === undefined) {
      if (!out.some(([other, , typed]) => other === target && typed === undefined)) out.push(tap)
    } else if (TOGGLE.test((target as HTMLInputElement).type)) {
      if (type === "change") out.push(tap)
    } else if (last?.[0] === target && last[2] !== undefined) out[out.length - 1] = tap
    else out.push(tap)
  }
  return out
}

function fill(field: HTMLInputElement, value: string, checked: boolean | undefined): void {
  if (TOGGLE.test(field.type)) {
    field.checked = !checked
    field.click()
    return
  }
  if (field.type !== "file") {
    // React compares with the last value set through the element's own property, so that one gets another value first.
    field.value = value ? "" : "0"
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), "value")!.set!.call(field, value)
  }
  for (const type of ["input", "change"]) field.dispatchEvent(new Event(type, { bubbles: true }))
}

/** Gives `el` what `taps` holds for it, in order; an element that hydration replaced gets nothing. */
export async function replayTaps(taps: EarlyTaps, el: Element): Promise<void> {
  const mine = taps.held.filter(([target]) => taps.rootOf(target) === el)
  for (const tap of mine) taps.held.splice(taps.held.indexOf(tap), 1)
  taps.done.add(el)
  for (const [target, event, value, checked] of meant(mine)) {
    if (!target.isConnected) continue
    if (value !== undefined) fill(target as HTMLInputElement, value, checked)
    else if (event.type === "submit") (target as unknown as HTMLFormElement).requestSubmit()
    else
      for (const type of (event as MouseEvent).detail ? [...PRESS, "click"] : ["click"])
        target.dispatchEvent(new (event.constructor as typeof Event)(type, event))
    // The library renders in a microtask, so the next handler sees what this one wrote.
    await Promise.resolve()
  }
}
