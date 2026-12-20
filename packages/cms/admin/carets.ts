import { el } from "./dom.ts"
import { pointAt, type Drawn } from "./text.ts"

/** How long the name of a member stays on their caret after it moved. */
const NAMED = 2000
const COLOURS = 8

/** The caret of another member in a text that is shown. */
export interface PeerCaret {
  from: string
  name: string
  host: HTMLElement
  /** Where in the text of `host` it is. */
  at: number
  /** Whether one's own caret is in that text too. */
  isHere: boolean
}

export interface PeerCarets {
  draw(carets: readonly PeerCaret[]): void
}

interface Line {
  element: HTMLElement
  caret: PeerCaret
  length: number
  named?: ReturnType<typeof setTimeout>
}

const colourOf = (from: string) => [...from].reduce((sum, one) => (sum * 31 + one.charCodeAt(0)) % 997, 0) % COLOURS
const typingHere = (names: readonly string[]) => `${names.join(", ")} ${names.length === 1 ? "is" : "are"} typing here`

let described = 0

/** The carets of the others, as lines over `surface`, and who types in a text as the description of its element. */
export function peerCarets(doc: Document, surface: HTMLElement, drawn: Drawn): PeerCarets {
  const layer = el(doc, "div", { class: "cms-peers", "aria-hidden": "true" })
  const said = el(doc, "p", { class: "cms-unseen", role: "status" })
  const notes = el(doc, "div", { hidden: "" })
  const lines = new Map<string, Line>()
  const descriptions = new Map<HTMLElement, HTMLElement>()
  let here = ""

  const describers = (host: HTMLElement) => (host.getAttribute("aria-describedby") ?? "").split(" ").filter(Boolean)
  const describe = (carets: readonly PeerCaret[]) => {
    const names = new Map<HTMLElement, string[]>()
    for (const { host, name } of carets) names.set(host, [...(names.get(host) ?? []), name])
    for (const [host, note] of descriptions) {
      if (names.has(host)) continue
      const left = describers(host).filter((id) => id !== note.id)
      if (left.length) host.setAttribute("aria-describedby", left.join(" "))
      else host.removeAttribute("aria-describedby")
      note.remove()
      descriptions.delete(host)
    }
    for (const [host, own] of names) {
      let note = descriptions.get(host)
      if (!note) {
        note = el(doc, "p", { id: `cms-peers-${++described}` })
        notes.append(note)
        descriptions.set(host, note)
        host.setAttribute("aria-describedby", [...describers(host), note.id].join(" "))
      }
      const text = typingHere([...new Set(own)])
      if (note.textContent !== text) note.textContent = text
    }
  }

  const place = ({ element, caret: { host, at } }: Line) => {
    const base = layer.getBoundingClientRect()
    let rect = host.getBoundingClientRect()
    let height = Math.min(rect.height, 24)
    if (!host.matches("textarea")) {
      const range = doc.createRange()
      range.setStart(...pointAt(host, at, drawn))
      const found = range.getClientRects?.()[0]
      if (found) {
        rect = found
        height = found.height
      }
    }
    element.style.left = `${rect.left - base.left}px`
    element.style.top = `${rect.top - base.top}px`
    element.style.height = `${height}px`
  }

  const placeAll = () => lines.forEach(place)
  const { ResizeObserver: Observer } = doc.defaultView! as { ResizeObserver?: typeof ResizeObserver }
  if (Observer) new Observer(placeAll).observe(surface)

  return {
    draw(carets) {
      if (!layer.parentNode) surface.after(layer, notes, said)
      const left = new Set(carets.map(({ from }) => from))
      for (const [from, { element, named }] of lines) {
        if (left.has(from)) continue
        clearTimeout(named)
        element.remove()
        lines.delete(from)
      }
      for (const caret of carets) {
        const length = caret.host.textContent!.length
        let line = lines.get(caret.from)
        const last = line
        if (!line) {
          const element = el(doc, "span", { class: "cms-peer", "data-colour": String(colourOf(caret.from)) }, [
            el(doc, "span", {}, [caret.name]),
          ])
          layer.append(element)
          line = { element, caret, length }
          lines.set(caret.from, line)
        }
        const { caret: before, length: was } = line
        // Text that was typed before or behind it by somebody else moves the line, not the caret.
        const isMoved = before.host !== caret.host || (before.at !== caret.at && was - before.at !== length - caret.at)
        Object.assign(line, { caret, length })
        if (!last || isMoved) {
          const { element } = line
          element.dataset.named = ""
          clearTimeout(line.named)
          line.named = setTimeout(() => delete element.dataset.named, NAMED)
        }
      }
      placeAll()
      describe(carets)
      const names = [...new Set(carets.filter(({ isHere }) => isHere).map(({ name }) => name))]
      const text = names.length ? `${names.join(", ")} ${names.length === 1 ? "is" : "are"} in this text too` : ""
      if (text !== here) said.textContent = text
      here = text
    },
  }
}
