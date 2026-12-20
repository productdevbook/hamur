/** The inputs `readonly` does nothing for. */
const NO_TEXT = ["button", "checkbox", "color", "file", "radio", "range", "reset", "submit"]
const HOSTS = "[contenteditable=true]"
const ACTS = "button, select, input, hamur-switch, hamur-checkbox"
/** The field of an extension, whose element the admin knows nothing of: each place in it may act. */
const FOREIGN = "[data-cms-extension]"
const LOCKED_TEXTS = "[readonly], [aria-readonly=true]"
const READING = /^(?:Tab|Escape|Shift|Control|Alt|Meta|F\d+)$/

const isText = (element: Element) =>
  element.matches("textarea") || (element.matches("input") && !NO_TEXT.includes((element as HTMLInputElement).type))

/** Whether a key moves on, copies or is a shortcut of the page. */
const isReading = ({ key, ctrlKey, metaKey }: KeyboardEvent) =>
  READING.test(key) || ((ctrlKey || metaKey) && /^[acs]$/i.test(key))

/** `root` and the open shadow trees in it. */
const treesOf = (root: ParentNode): ParentNode[] => [
  root,
  ...[...root.querySelectorAll("*")].flatMap(({ shadowRoot }) => (shadowRoot ? treesOf(shadowRoot) : [])),
]

const EVENTS = ["beforeinput", "cut", "paste", "drop", "dragstart", "keydown", "pointerdown", "mousedown", "click"]

/**
 * Makes `control` read-only until the returned function is called: its texts still take the focus, are read out with the text of the
 * element `description`, selected and copied, and what else is in it does nothing. So is the element of an extension, with its open shadow
 * trees and whatever it adds meanwhile. An `inert` control would be hidden from a screen reader.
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
  const locked = new Set<Element>()
  const lock = (element: Element) => {
    if (locked.has(element)) return
    locked.add(element)
    describe(element)
    if (isText(element)) set(element, "readonly", "")
    else if (element.matches(HOSTS)) {
      // With a tabindex first, an element that has the focus keeps it.
      set(element, "tabindex", "0")
      set(element, "aria-readonly", "true")
      set(element, "contenteditable", "false")
    } else if (element.matches(ACTS)) set(element, "aria-disabled", "true")
  }
  const lockIn = (root: ParentNode) => {
    for (const element of root.querySelectorAll(`textarea, ${HOSTS}, ${ACTS}, [tabindex]`)) lock(element)
  }
  lockIn(control)
  for (const host of control.querySelectorAll(FOREIGN)) {
    describe(host)
    set(host, "aria-disabled", "true")
    // The element comes once the script of the extensions is loaded, and may draw itself anew at any time.
    const added = new control.ownerDocument.defaultView!.MutationObserver(() => lockTrees())
    const lockTrees = () => {
      for (const tree of treesOf(host)) {
        lockIn(tree)
        added.observe(tree, { childList: true, subtree: true })
      }
    }
    lockTrees()
    undo.push(() => added.disconnect())
  }
  control.dataset.cmsLocked = ""
  const block = (event: Event) => {
    const target = event.composedPath()[0] as Element
    const own = event.target as Element
    const isAct = target.closest(ACTS) !== null || (own.closest(FOREIGN) !== null && !own.closest(".cms-code"))
    const isRead = target.closest(LOCKED_TEXTS) !== null
    if (event.type === "keydown") {
      if (isReading(event as KeyboardEvent)) return
      event.stopImmediatePropagation()
      if (!isRead) event.preventDefault()
      return
    }
    if (["pointerdown", "mousedown", "click"].includes(event.type) && (isRead || !isAct)) return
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
