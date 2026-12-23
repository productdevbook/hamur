import type { EarlyTaps, HeldTap, TappedElement } from "../app/early-taps.ts"

/**
 * The inline script of a page that hydrates, before its styles: until a call of `globalThis[name]` names the nearest element of `scope` around the target,
 * it stops, in the window's capture phase, each event only the app can answer, and lists it.
 *
 * - A click on a link, a label, a player's `controls`, a `summary`, a text field, a `popovertarget` or `commandfor` button is the browser's: it passes.
 * - So does a submission with an address: the `action` of the form or the `formaction` of its button. One without would load the page
 *   again without its handler, so it is held, with its button.
 * - `input` and `change` are listed with the field's value, which hydration may reset; `compositionend` says an input method is done.
 * - A press is stopped with its click, which brings it back: a library that replays events itself would answer it twice.
 *
 * A click or a submission still listed after 10 s is let go: the page's own scripts and the browser get it. One listed when the
 * visitor leaves is dropped, as the back/forward cache would run it on the way back.
 * `replay` is the URL of `replay-taps.ts` on an island page; the client entry of another page sets `load` itself.
 * The build writes this function's text, minified, into the document; it reads nothing outside itself.
 */
export function holdTaps(name: string, scope: string, replay?: string): void {
  const held: HeldTap[] = []
  const done = new WeakSet<Element>()
  const lazy = new WeakSet<Element>()
  const rootOf = (target: Element) => {
    const part = target.closest?.("hamur-hydrate")
    return part && lazy.has(part) ? part : target.closest?.(scope)
  }
  let passing: boolean | undefined
  const free = (entry: HeldTap) => {
    const at = held.indexOf(entry)
    if (at < 0) return
    held.splice(at, 1)
    const [target, event] = entry
    passing = true
    if (event.type === "submit") (event.target as HTMLFormElement).requestSubmit((event as SubmitEvent).submitter)
    else target.dispatchEvent(new (event.constructor as typeof Event)(event.type, event))
    passing = false
  }
  const listen = (event: Event) => {
    const { type } = event
    const target = event.target as HTMLInputElement & HTMLSelectElement
    const root = rootOf(target)
    if (passing || !root || (done.has(root) && !taps.waits?.(target))) return
    const entry: HeldTap = [target, event]
    if (/^(in|ch|co)/.test(type)) {
      if (!("form" in target)) return
      entry[2] = target.value
      entry[3] = target.checked ?? (target.options && [...target.options].map((option) => option.selected))
    } else {
      const control = ((event as SubmitEvent).submitter ??
        target.closest("[*|href],[controls],label,summary,button,input,select,textarea")) as HTMLButtonElement | null
      const kind = control?.form !== undefined ? control.type : ""
      const form = type === "submit" ? (event.target as HTMLFormElement) : /^(submit|image)/.test(kind) && control!.form
      if (
        form
          ? form.matches("[action],[method=dialog]") || control?.matches("[formaction],[formmethod=dialog]")
          : control &&
            (!/^(button|submit|reset|image|checkbox|radio)/.test(kind) ||
              control.matches("[popovertarget],[commandfor]"))
      )
        return
      // The `change` of a checkbox follows its click and says what the visitor chose.
      if (/(down|up)$/.test(type) || /^(checkbox|radio)/.test(kind)) return event.stopPropagation()
      entry[0] = control ?? target
      event.preventDefault()
      setTimeout(free, 1e4, entry)
    }
    event.stopPropagation()
    ;(root as TappedElement).hamurTapped = true
    held.push(entry)
    if (done.has(root)) taps(root)
  }
  for (const type of "click submit input change compositionend pointerdown mousedown pointerup mouseup".split(" "))
    addEventListener(type, listen, true)
  addEventListener("pagehide", () => (held.length = 0))
  const taps = ((el, lost) => {
    const mine = () => held.filter(([target]) => rootOf(target) === el)
    const pass = () => {
      if (el) done.add(el)
      mine().forEach(free)
    }
    if (!lost && mine()[0])
      taps
        .load()
        .then((module) => module.replayTaps(taps, el!))
        .catch(pass)
    else pass()
  }) as EarlyTaps
  ;(globalThis as unknown as Record<string, EarlyTaps>)[name] = Object.assign(taps, {
    held,
    done,
    lazy,
    rootOf,
    load: () => import(replay!),
  })
}
