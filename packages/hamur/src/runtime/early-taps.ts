import type { EarlyTaps, HeldTap, TappedElement } from "../app/early-taps.ts"

/**
 * The inline script of a page that hydrates, before its styles: until a call of `globalThis[name]` names the nearest element of `scope` around the target,
 * it stops, in the window's capture phase, each event only the app can answer, and lists it.
 *
 * - A click on a link, a label, a `summary`, a text field, a `popovertarget` or `commandfor` button, or a submit button whose
 *   form has an `action`, is the browser's: it passes.
 * - A form without an `action` would load the page again without its handler, so its submission is held.
 * - `input` and `change` are listed with the field's value, which hydration may reset.
 *
 * A click or a submission still listed after 10 s is let go: the page's own scripts and the browser get it.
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
  const listen = (event: Event) => {
    let target = event.target as HTMLInputElement
    const { type } = event
    const root = rootOf(target)
    if (passing || !root || done.has(root)) return
    const entry: HeldTap = [target, event]
    if (/^(input|change)/.test(type)) {
      if (!("form" in target)) return
      entry[2] = target.value
      entry[3] = target.checked
    } else {
      let form: HTMLFormElement | false | null = type === "submit" && (target as unknown as HTMLFormElement)
      const control = !form && target.closest<HTMLInputElement>("[href],label,summary,button,input,select,textarea")
      if (control) {
        const kind = "form" in control ? control.type : ""
        if (
          !/^(button|submit|reset|image|checkbox|radio)/.test(kind) ||
          control.matches("[popovertarget],[commandfor],[formaction]")
        )
          return
        // Its `change` follows and says what the visitor chose.
        if (/^(checkbox|radio)/.test(kind)) return event.stopPropagation()
        entry[0] = target = control
        form = /^(submit|image)/.test(kind) && control.form
      }
      if (form) {
        if (form.matches("[action],[method=dialog]")) return
        event.preventDefault()
      }
      setTimeout(() => {
        const at = held.indexOf(entry)
        if (at < 0) return
        held.splice(at, 1)
        passing = true
        if (type === "submit") (target as unknown as HTMLFormElement).requestSubmit()
        else target.click?.()
        passing = false
      }, 1e4)
    }
    event.stopPropagation()
    ;(root as TappedElement).hamurTapped = true
    held.push(entry)
  }
  for (const type of ["click", "submit", "input", "change"]) addEventListener(type, listen, true)
  const taps = ((el) => {
    const pass = () => el && done.add(el)
    if (held.some(([target]) => rootOf(target) === el))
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
