import type { EarlyTaps, HeldTap } from "./early-taps.ts"

const TOGGLE = /^(checkbox|radio)$/
// Menus of several libraries open on the press, not on the click.
const PRESS = ["pointerdown", "mousedown", "pointerup", "mouseup"]

/** One entry for each toggle and for each run of typing in a field; a click straight after one on the same element is the visitor trying again. */
function meant(taps: HeldTap[]): HeldTap[] {
  const out: HeldTap[] = []
  for (const tap of taps) {
    const [target, { type }, value] = tap
    const last = out.at(-1)
    const again = last?.[0] === target && (last[2] === undefined) === (value === undefined)
    if (value === undefined) {
      if (!again || last![1].type !== type) out.push(tap)
    } else if (TOGGLE.test((target as HTMLInputElement).type)) {
      if (type === "change") out.push(tap)
    } else if (again) out[out.length - 1] = tap
    else out.push(tap)
  }
  return out
}

function fill(field: HTMLInputElement, value: string, checked: HeldTap[3]): void {
  if (TOGGLE.test(field.type)) {
    field.checked = !checked
    field.click()
    return
  }
  if (Array.isArray(checked))
    [...(field as unknown as HTMLSelectElement).options].forEach((option, i) => (option.selected = checked[i] ?? false))
  else if (field.type !== "file") {
    // React compares with the last value set through the element's own property, so that one gets another value first.
    field.value = value ? "" : "0"
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), "value")!.set!.call(field, value)
  }
  for (const type of ["input", "change"]) field.dispatchEvent(new Event(type, { bubbles: true }))
}

/** Gives `el` what `taps` holds for it, in order; an element that hydration replaced gets nothing, and one whose part still loads waits. */
export async function replayTaps(taps: EarlyTaps, el: Element): Promise<void> {
  taps.done.add(el)
  const all = taps.held.filter(([target]) => taps.rootOf(target) === el)
  const mine = all.filter(([target]) => !taps.waits?.(target))
  if (mine.length < all.length) setTimeout(() => taps(el), 50)
  for (const tap of mine) taps.held.splice(taps.held.indexOf(tap), 1)
  for (const [target, event, value, checked] of meant(mine)) {
    if (!target.isConnected) continue
    if (value !== undefined) {
      const field = target as HTMLInputElement
      // A value set while an input method composes would end the composition.
      if ((event as InputEvent).isComposing)
        field.addEventListener("compositionend", () => fill(field, field.value, undefined), { once: true })
      else fill(field, value, checked)
    } else if (event.type === "submit") {
      const form = event.target as HTMLFormElement
      const submitter = (event as SubmitEvent).submitter as HTMLButtonElement | null
      if (!submitter || submitter.form === form) form.requestSubmit(submitter)
    } else
      for (const type of (event as MouseEvent).detail ? [...PRESS, "click"] : ["click"])
        target.dispatchEvent(new (event.constructor as typeof Event)(type, event))
    // The library renders in a microtask, so the next handler sees what this one wrote.
    await Promise.resolve()
  }
}
