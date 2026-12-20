import { DEFAULT_TIME_ZONE, isTimeZone, momentsAt, offsetText, wallTime } from "../src/time-zone.ts"
import { el } from "./dom.ts"
import { refusalLine, type Control } from "./form.ts"

/** The zone the admin shows and reads times in: the site's, and UTC when it has none or this browser does not know it. */
export const shownZone = (zone: string | undefined): string => (isTimeZone(zone) ? zone : DEFAULT_TIME_ZONE)

export interface MomentField {
  element: HTMLElement
  native: HTMLInputElement
  /** Shows `at`, which `read` gives back to the millisecond until someone picks another time. */
  set(at: Date | null): void
  /** The time picked, `null` for none; `undefined` when it is none, which the field then says. */
  read(): Date | null | undefined
  /** What `read` gives, with nothing said. */
  picked(): Date | null | undefined
  /** Why the time picked is none; `undefined` for a time, and for an empty field. */
  problem(): string | undefined
  /** Shows `issues` at the end of the field, in place of those shown before. */
  refuse: Control["refuse"]
  isChanged(): boolean
  /** Whether its time, and which of two it is, can be picked. */
  disable(isDisabled: boolean): void
}

/**
 * A date and time in `zone`. A time the clocks skip is refused, and of one they show twice the field asks which is meant, the first
 * until someone chooses.
 */
export function momentField(doc: Document, id: string, label: string, zone: string): MomentField {
  const native = el(doc, "input", { id, type: "datetime-local" }) as HTMLInputElement
  const which = el(doc, "select", {
    id: `${id}-which`,
    "aria-label": `${label}: which of the two`,
  }) as HTMLSelectElement
  which.hidden = true
  const element = el(doc, "div", { class: "cms-field" }, [
    el(doc, "label", { for: id }, [`${label} (${zone})`]),
    el(doc, "hamur-input", {}, [native]),
    which,
  ])
  const refuse = refusalLine(doc, element, native)
  let base: Date | null = null
  const shown = () => `${native.value} ${which.value}`
  let first = shown()
  const offer = (chosen = 0) => {
    refuse([])
    const moments = momentsAt(native.value, zone)
    which.hidden = moments.length < 2
    which.replaceChildren(
      ...(moments.length < 2 ? [] : moments).map((moment, index) =>
        el(doc, "option", { value: String(index) }, [
          `The ${index === 0 ? "first" : "second"} time the clocks show it (${offsetText(moment, zone)})`,
        ]),
      ),
    )
    if (moments.length > 1) which.value = String(chosen)
  }
  for (const name of ["input", "change"]) native.addEventListener(name, () => offer())
  const isChanged = () => shown() !== first || native.validity.badInput
  const isEmpty = () => native.value === "" && !native.validity.badInput
  const picked = () => {
    if (!isChanged()) return base
    return isEmpty() ? null : momentsAt(native.value, zone)[Number(which.value) || 0]
  }
  const problem = () => {
    if (picked() !== undefined) return undefined
    return native.validity.badInput ? "Not a whole date and time" : `The clocks of ${zone} skip this time; pick another`
  }
  return {
    element,
    native,
    isChanged,
    picked,
    problem,
    refuse,
    disable(isDisabled) {
      native.disabled = which.disabled = isDisabled
    },
    set(at) {
      base = at
      native.value = at ? wallTime(at, zone) : ""
      const second = at ? momentsAt(native.value, zone)[1] : undefined
      offer(second && at! >= second ? 1 : 0)
      first = shown()
    },
    read() {
      const message = problem()
      refuse(message === undefined ? [] : [{ path: [], message }])
      return picked()
    },
  }
}
