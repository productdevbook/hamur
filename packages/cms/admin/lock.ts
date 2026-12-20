/** The inputs `readonly` does nothing for. */
const NO_TEXT = ["button", "checkbox", "color", "file", "radio", "range", "reset", "submit"]
const HOSTS = "[contenteditable=true]"
const ACTS = "button, select, input, hamur-switch, hamur-checkbox"
const LOCKED_TEXTS = "[readonly], [aria-readonly=true]"
const READING = /^(?:Tab|Escape|Shift|Control|Alt|Meta|F\d+)$/

const isText = (element: Element) =>
  element.matches("textarea") || (element.matches("input") && !NO_TEXT.includes((element as HTMLInputElement).type))

/** Whether a key moves on, copies or is a shortcut of the page. */
const isReading = ({ key, ctrlKey, metaKey }: KeyboardEvent) =>
  READING.test(key) || ((ctrlKey || metaKey) && /^[acs]$/i.test(key))

const EVENTS = ["beforeinput", "cut", "paste", "drop", "dragstart", "keydown", "pointerdown", "mousedown", "click"]

/**
 * Makes `control` read-only until the returned function is called: its texts still take the focus, are read out with the text of the
 * element `description`, selected and copied, and what else is in it does nothing. An `inert` control would be hidden from a screen reader.
 */
export function lockControl(control: HTMLElement, description: string): () => void {
  const undo: Array<() => void> = []
  const set = (element: Element, name: string, value: string) => {
    const before = element.getAttribute(name)
    element.setAttribute(name, value)
    undo.push(() => (before === null ? element.removeAttribute(name) : element.setAttribute(name, before)))
  }
  const describers = (element: Element) => (element.getAttribute("aria-describedby") ?? "").split(" ").filter(Boolean)
  const describe = (element: Element) => {
    element.setAttribute("aria-describedby", [...describers(element), description].join(" "))
    undo.push(() => {
      const left = describers(element).filter((id) => id !== description)
      if (left.length) element.setAttribute("aria-describedby", left.join(" "))
      else element.removeAttribute("aria-describedby")
    })
  }
  for (const element of control.querySelectorAll(`textarea, ${HOSTS}, ${ACTS}, [tabindex]`)) {
    describe(element)
    if (isText(element)) set(element, "readonly", "")
    else if (element.matches(HOSTS)) {
      // With a tabindex first, an element that has the focus keeps it.
      set(element, "tabindex", "0")
      set(element, "aria-readonly", "true")
      set(element, "contenteditable", "false")
    } else if (element.matches(ACTS)) set(element, "aria-disabled", "true")
  }
  control.dataset.cmsLocked = ""
  const block = (event: Event) => {
    const target = event.target as Element
    const isRead = target.closest(LOCKED_TEXTS) !== null
    if (event.type === "keydown") {
      if (isReading(event as KeyboardEvent)) return
      event.stopImmediatePropagation()
      if (!isRead) event.preventDefault()
      return
    }
    if (["pointerdown", "mousedown", "click"].includes(event.type) && (isRead || !target.closest(ACTS))) return
    event.stopImmediatePropagation()
    event.preventDefault()
  }
  for (const name of EVENTS) control.addEventListener(name, block, { capture: true })
  return () => {
    for (const name of EVENTS) control.removeEventListener(name, block, { capture: true })
    for (const step of undo.reverse()) step()
    delete control.dataset.cmsLocked
  }
}
