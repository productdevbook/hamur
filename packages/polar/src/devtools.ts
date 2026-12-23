import { defineDevtoolsApp } from "hamur/app"
import type { TabAction, TabCustomer, TabOrder, TabOverview, TabSubscription } from "./server/devtools.ts"

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
const BUTTON = `inline-flex items-center h-6 px-2 rounded-md border-0 bg-transparent text-fg-2 ring-1 ring-inset ring-line-strong font-medium text-xs whitespace-nowrap cursor-pointer hover:bg-hover hover:text-fg disabled:opacity-40 disabled:cursor-default ${FOCUS}`
const HEAD = "flex items-center gap-2 h-8 px-4 bg-field text-xs font-medium text-fg-2"
const NOTICE = "m-0 px-4 py-3 text-sm text-fg-3"
const ROW = "flex flex-wrap items-center gap-2 min-h-8"
const CHIP = "inline-flex items-center h-5 px-1.5 rounded-md bg-field ring-1 ring-inset ring-line font-mono text-2xs"
/** How often the panel looks again, for what happens in the app's own pages. */
const EVERY = 2000

const LABELS: Record<TabAction, string> = {
  renew: "Renew",
  failPayment: "Fail the payment",
  endPeriod: "End the period",
  revoke: "Revoke",
  refund: "Refund",
  refundAndRevoke: "Refund and revoke",
  hold: "Hold webhooks",
  release: "Let them go",
  releaseReversed: "Let them go reversed",
  sendAgain: "Send again",
}

const element = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] => {
  const node = Object.assign(document.createElement(tag), props)
  node.append(...children)
  return node
}

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))

async function call(path: string, body?: unknown): Promise<TabOverview> {
  const init =
    body === undefined
      ? {}
      : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }
  const response = await fetch(`api/polar/${path}`, init)
  const answer = (await response.json().catch(() => ({}))) as TabOverview & { error?: string }
  if (!response.ok) throw new Error(answer.error ?? `api/polar/${path} answered ${response.status}`)
  return answer
}

const moneyOf = (cents: number, currency: string): string => {
  const format = new Intl.NumberFormat(undefined, { style: "currency", currency })
  return format.format(cents / 10 ** (format.resolvedOptions().maximumFractionDigits ?? 2))
}

const chips = (names: readonly string[], color: string): Node[] =>
  names.map((name) => element("span", { className: `${CHIP} ${color}` }, name))

export default defineDevtoolsApp({
  init(canvas) {
    canvas.className = "flex flex-col flex-1 min-h-0"
    const note = element("p", { className: "m-0 px-4 py-1 text-xs text-red empty:hidden" })
    note.dataset.error = ""
    note.setAttribute("role", "alert")
    const body = element("div", { className: "flex-1 min-h-0 overflow-auto" })
    canvas.append(note, body)

    let painted = ""
    let busy = false
    let stopped = false
    let asked = 0

    const button = (action: TabAction, id?: string): HTMLElement => {
      const node = element("button", { type: "button", className: BUTTON, disabled: busy }, LABELS[action])
      node.dataset.action = action
      if (id !== undefined) node.dataset.id = id
      node.addEventListener("click", () => void act(action, id))
      return node
    }

    const subscription = ({ id, product, status, periodEnd, cancelled, actions }: TabSubscription): HTMLElement => {
      const until = new Date(periodEnd).toLocaleDateString()
      const node = element(
        "li",
        { className: ROW },
        element("strong", { className: "font-mono text-xs font-medium text-fg" }, product),
        element("span", { className: `text-xs ${status === "past_due" ? "text-red" : "text-fg-3"}` }, status),
        element("span", { className: "text-xs text-fg-4" }, `${cancelled ? "ends" : "period ends"} ${until}`),
        ...actions.map((action) => button(action, id)),
      )
      node.dataset.subscription = product
      return node
    }

    const order = ({ id, product, amount, refunded, currency, actions }: TabOrder): HTMLElement => {
      const node = element(
        "li",
        { className: ROW },
        element("span", { className: "text-xs text-fg-3" }, "Order"),
        element("span", { className: "font-mono text-xs text-fg-2" }, product),
        element("span", { className: "text-xs text-fg-2" }, moneyOf(amount, currency)),
        ...(refunded
          ? [element("span", { className: "text-xs text-red" }, `${moneyOf(refunded, currency)} given back`)]
          : []),
        ...actions.map((action) => button(action, id)),
      )
      node.dataset.order = product
      return node
    }

    const customer = ({ id, access, granted, subscriptions, orders }: TabCustomer): HTMLElement => {
      const lags =
        id !== null && granted !== undefined && granted.toSorted().join() !== (access ?? []).toSorted().join()
      const node = element(
        "li",
        { className: "px-4 py-2 border-b border-line" },
        element(
          "div",
          { className: ROW },
          element("strong", { className: "text-sm font-medium text-fg break-all" }, id ?? "A guest"),
          ...(access?.length
            ? chips(access, "text-green")
            : [element("span", { className: "text-xs text-fg-4" }, "no access")]),
          ...(lags
            ? [element("span", { className: "text-xs text-fg-3" }, `Polar: ${granted.join(", ") || "nothing"}`)]
            : []),
        ),
        element("ul", { className: "m-0 p-0 list-none" }, ...subscriptions.map(subscription), ...orders.map(order)),
      )
      if (id !== null) node.dataset.customer = id
      return node
    }

    function paint(overview: TabOverview): void {
      const { server, acts, customers, webhooks, held, waiting } = overview
      const heading = (title: string, ...more: Node[]) => element("h2", { className: `m-0 ${HEAD}` }, title, ...more)
      const waits = element("span", { className: "font-normal text-fg-3" }, waiting ? `${waiting} waiting` : "")
      waits.dataset.waiting = String(waiting)
      body.replaceChildren(
        element(
          "p",
          { className: NOTICE },
          acts
            ? "The fake answers for Polar: no money moves."
            : `Polar's ${server} answers. This panel shows the app's copy and changes nothing.`,
        ),
        heading("Customers"),
        customers.length
          ? element("ul", { className: "m-0 p-0 list-none" }, ...customers.map(customer))
          : element("p", { className: NOTICE }, "Nobody has bought anything yet"),
        heading(
          "Webhooks",
          waits,
          ...(acts ? (held ? [button("release"), button("releaseReversed")] : [button("hold")]) : []),
        ),
        webhooks.length
          ? element(
              "ul",
              { className: "m-0 px-4 list-none" },
              ...webhooks.map(({ id, type, at, status, did, again }) => {
                const node = element(
                  "li",
                  { className: ROW },
                  element("time", { className: "text-xs text-fg-4", dateTime: at }, new Date(at).toLocaleTimeString()),
                  element(
                    "span",
                    { className: `text-xs ${status === 202 ? "text-green" : "text-red"}` },
                    String(status),
                  ),
                  element("span", { className: "font-mono text-xs text-fg" }, type),
                  element("span", { className: "text-xs text-fg-3" }, did),
                  ...(again ? [button("sendAgain", id)] : []),
                )
                node.dataset.webhook = type
                return node
              }),
            )
          : element("p", { className: NOTICE }, "No webhook since hamur dev started"),
      )
    }

    async function show(read: () => Promise<TabOverview>): Promise<void> {
      const turn = ++asked
      try {
        const overview = await read()
        if (stopped || turn !== asked) return
        const next = JSON.stringify(overview)
        note.textContent = ""
        if (next === painted) return
        painted = next
        paint(overview)
      } catch (error) {
        if (turn === asked) note.textContent = messageOf(error)
      }
    }

    async function act(action: TabAction, id: string | undefined): Promise<void> {
      if (busy) return
      busy = true
      for (const node of body.querySelectorAll("button")) node.disabled = true
      await show(() => call("act", { action, ...(id === undefined ? {} : { id }) }))
      busy = false
      for (const node of body.querySelectorAll("button")) node.disabled = false
    }

    const look = () => {
      if (!busy && !document.hidden) void show(() => call("overview"))
    }
    look()
    const timer = setInterval(look, EVERY)
    return () => {
      stopped = true
      clearInterval(timer)
    }
  },
})
