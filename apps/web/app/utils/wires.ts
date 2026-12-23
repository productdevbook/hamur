import { still } from "./dom.ts"

interface End {
  x: number
  y: number
  dx: number
  dy: number
}

interface Ends {
  a: End
  b: End
}

interface Wire {
  group: SVGGElement
  from: HTMLElement
  /** The socket it is plugged into; without one it hangs. */
  to: HTMLElement | null
  /** Where the plug is while the reader pulls it. */
  held?: End | undefined
  at?: Ends | undefined
  frame: number
}

const NS = "http://www.w3.org/2000/svg"
const PLUG =
  '<g><rect class="sv-w-boot" x="13" y="-7" width="17" height="14" rx="4"/><rect class="sv-w-plug" x="-9" y="-9" width="25" height="18" rx="3"/><rect class="sv-w-shade" x="-9" y="4" width="25" height="5" rx="2"/></g>'

/** The way a cable leaves its socket; `--to: top` is that of a narrow screen, where the parts are below each other. */
const WAYS: Record<string, [dx: number, dy: number]> = { right: [1, 0], left: [-1, 0], bottom: [0, 1], top: [0, -1] }

const svg = <T extends SVGElement>(name: string, attributes: Record<string, string>): T => {
  const element = document.createElementNS(NS, name) as T
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value)
  return element
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))
const between = (from: End, to: End, part: number): End => {
  const mix = (key: keyof End) => from[key] + (to[key] - from[key]) * part
  return { x: mix("x"), y: mix("y"), dx: mix("dx"), dy: mix("dy") }
}

/** The curve of a cable that leaves both sockets straight and sags between them. */
function curve({ a, b }: Ends): string {
  const far = Math.hypot(b.x - a.x, b.y - a.y)
  const sameWay = a.dx === b.dx
  const pull = a.dx && sameWay ? 20 : Math.min(clamp(far * 0.42, 26, 170), Math.max(14, (far - 52) * 0.5))
  const sag = a.dy || sameWay || Math.abs(b.y - a.y) > 160 ? 0 : Math.min(34, far * 0.1)
  const [ax, ay, bx, by] = [a.x + a.dx * 26, a.y + a.dy * 26, b.x + b.dx * 26, b.y + b.dy * 26]
  const points = [
    [ax, ay],
    [ax + a.dx * pull, ay + a.dy * pull + sag],
    [bx + b.dx * pull, by + b.dy * pull + sag],
    [bx, by],
  ].map((point) => point.map((value) => value.toFixed(1)).join(" "))
  return `M${points[0]}C${points.slice(1).join(" ")}`
}

const place = ({ x, y, dx, dy }: End): string =>
  `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${((Math.atan2(dy, dx) * 180) / Math.PI).toFixed(1)})`

/** The cables over an element: from a socket to a socket, or hanging from the first. */
export class Wires {
  readonly #box: HTMLElement
  readonly #wires = new Map<string, Wire>()
  readonly #svg = svg<SVGSVGElement>("svg", { class: "sv-wires", "aria-hidden": "true" })
  readonly #sizes = new ResizeObserver(() => this.#drawAll())

  constructor(box: HTMLElement) {
    this.#box = box
    box.append(this.#svg)
    this.#sizes.observe(box)
    void document.fonts.ready.then(() => this.#drawAll())
  }

  stop(): void {
    this.#sizes.disconnect()
    for (const { frame } of this.#wires.values()) cancelAnimationFrame(frame)
    this.#svg.remove()
  }

  /** Plugs a cable in, or leaves it hanging without `to`. */
  set(id: string, from: HTMLElement, to: HTMLElement | null): void {
    let wire = this.#wires.get(id)
    if (!wire) {
      const group = svg<SVGGElement>("g", {})
      group.innerHTML = `<path class="sv-w-side"/><path class="sv-w-top" transform="translate(0 -1.4)"/>${PLUG}${PLUG}`
      this.#svg.append(group)
      wire = { group, from, to, frame: 0 }
      this.#wires.set(id, wire)
    }
    wire.to?.removeAttribute("data-on")
    from.dataset.on = ""
    if (to) to.dataset.on = ""
    const was = wire.at
    wire.to = to
    wire.held = undefined
    cancelAnimationFrame(wire.frame)
    if (!was || still()) return this.#draw(wire)
    const moving = wire
    const start = performance.now()
    const step = (now: number) => {
      const time = Math.min(1, (now - start) / 280)
      const part = 1 - (1 - time) ** 3
      const goal = this.#ends(moving)
      this.#paint(moving, { a: between(was.a, goal.a, part), b: between(was.b, goal.b, part) })
      if (time < 1) moving.frame = requestAnimationFrame(step)
    }
    wire.frame = requestAnimationFrame(step)
  }

  /** A dot runs along the cable; with `back`, from its second end to its first. */
  async pulse(id: string, ms: number, back = false): Promise<void> {
    const wire = this.#wires.get(id)
    if (!wire || still()) return
    const path = wire.group.querySelector("path")!
    const length = path.getTotalLength()
    const dot = svg("circle", { r: "8", class: "sv-w-dot" })
    wire.group.append(dot)
    const start = performance.now()
    await new Promise<void>((done) => {
      const step = (now: number) => {
        const part = Math.min(1, (now - start) / ms)
        const { x, y } = path.getPointAtLength(length * (back ? 1 - part : part))
        dot.setAttribute("cx", String(x))
        dot.setAttribute("cy", String(y))
        if (part < 1) requestAnimationFrame(step)
        else done()
      }
      requestAnimationFrame(step)
    })
    dot.remove()
  }

  /** The socket is pressed, or its plug is dragged: `pull(true)` when it ends in the socket. */
  drag(id: string, button: HTMLElement, target: HTMLElement, pull: (plugged: boolean) => void): void {
    let from: [x: number, y: number] | undefined
    let moved = false
    button.addEventListener("pointerdown", (event) => {
      if (event.button) return
      from = [event.clientX, event.clientY]
      moved = false
      button.setPointerCapture(event.pointerId)
    })
    button.addEventListener("pointermove", ({ clientX, clientY }) => {
      const wire = this.#wires.get(id)
      if (!from || !wire?.at || (!moved && Math.hypot(clientX - from[0], clientY - from[1]) < 6)) return
      moved = true
      const box = this.#box.getBoundingClientRect()
      cancelAnimationFrame(wire.frame)
      wire.held = { x: clientX - box.x, y: clientY - box.y, dx: -wire.at.a.dx, dy: -wire.at.a.dy }
      this.#draw(wire)
    })
    const onUp = ({ clientX, clientY }: PointerEvent) => {
      if (!from) return
      from = undefined
      if (!moved) return
      const { left, right, top, bottom } = target.closest(".sv-row")!.getBoundingClientRect()
      pull(clientX > left - 40 && clientX < right + 20 && clientY > top - 14 && clientY < bottom + 14)
    }
    button.addEventListener("pointerup", onUp)
    button.addEventListener("pointercancel", onUp)
    button.addEventListener("click", () => {
      if (!moved) pull(button.getAttribute("aria-pressed") !== "true")
      moved = false
    })
  }

  #end(socket: HTMLElement): End {
    const box = this.#box.getBoundingClientRect()
    const { x, y, width, height } = socket.getBoundingClientRect()
    const [dx, dy] = WAYS[getComputedStyle(socket).getPropertyValue("--to").trim()] ?? WAYS.right!
    return { x: x - box.x + width / 2, y: y - box.y + height / 2, dx, dy }
  }

  #ends({ from, to, held }: Wire): Ends {
    const a = this.#end(from)
    if (held) return { a, b: held }
    if (to) return { a, b: this.#end(to) }
    const right = this.#box.clientWidth
    if (!a.dy) return { a, b: { x: Math.min(right - 12, a.x + a.dx * 74), y: a.y + 58, dx: 0, dy: -1 } }
    const way = a.x + 84 > right ? -1 : 1
    return { a, b: { x: a.x + way * 62, y: a.y + a.dy * 58, dx: -way, dy: 0 } }
  }

  #drawAll(): void {
    for (const wire of this.#wires.values()) this.#draw(wire)
  }

  #draw(wire: Wire): void {
    this.#paint(wire, this.#ends(wire))
  }

  #paint(wire: Wire, ends: Ends): void {
    wire.at = ends
    const [side, top, first, second] = wire.group.children
    const line = curve(ends)
    side!.setAttribute("d", line)
    top!.setAttribute("d", line)
    first!.setAttribute("transform", place(ends.a))
    second!.setAttribute("transform", place(ends.b))
  }
}
