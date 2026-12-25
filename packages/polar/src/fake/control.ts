import { POLAR_FIELDS } from "../polar-fields.ts"
import { isObject } from "../server/state.ts"
import { isBillable, type Actions } from "./actions.ts"
import { emailProblem } from "./api.ts"
import { usedUnits } from "./bodies.ts"
import type { Catalog } from "./catalog.ts"
import type { Change, FakeCustomer, FakeStore, FakeSubscription } from "./data.ts"
import type { createDelivery } from "./webhooks.ts"

/** What is wrong with an argument, as HAMUR_E7201 says it. */
export interface ControlProblem {
  subject: string
  expected: string
  shown: string
}

export type ControlAnswer = { result: unknown } | { problem: ControlProblem }

export interface ControlOptions {
  store: FakeStore
  catalog: Catalog
  actions: Actions
  delivery: ReturnType<typeof createDelivery>
}

class Wrong extends Error {
  readonly problem: ControlProblem

  constructor(subject: string, expected: string, value: unknown) {
    super(subject)
    this.problem = { subject: `fakePolar.${subject}`, expected, shown: String(JSON.stringify(value)) }
  }
}

const isCount = (value: unknown): value is number => Number.isInteger(value) && Number(value) >= 0

const list = (names: readonly string[]) => names.map((name) => JSON.stringify(name)).join(", ") || "nothing"

/** An address for a customer the test names by an ID alone: nobody can ever register a domain below `.test`. */
const emailOf = (id: string): string => (emailProblem(id) ? `${id.replace(/[^\w.-]+/g, "-")}@buyer.test` : id)

/** The methods of `fakePolar`: what a buyer, a bank or time does to a customer. */
export function createControl({ store, catalog, actions, delivery }: ControlOptions) {
  function text(subject: string, value: unknown): string {
    if (typeof value !== "string" || value === "") throw new Wrong(subject, "a non-empty string", value)
    return value
  }

  function oneOf(subject: string, option: string, names: readonly string[], value: unknown): string {
    const name = names.find((candidate) => candidate === value)
    if (name === undefined) throw new Wrong(subject, `one of ${option} (${list(names)})`, value)
    return name
  }

  const customerOf = ({ data }: Change, id: string): FakeCustomer | undefined =>
    data.customers.find(({ externalId, deletedAt }) => externalId === id && deletedAt === null)

  function subscriptionsOf(change: Change, method: string, value: unknown): FakeSubscription[] {
    const customer = customerOf(change, text(`${method}: customer`, value))
    const found = change.data.subscriptions.filter((row) => row.customer === customer?.id && isBillable(row))
    if (!found.length) throw new Wrong(`${method}: customer`, "someone with a subscription", value)
    return found
  }

  /** Changes the data, then waits until the app has answered the webhooks. */
  async function act(work: (change: Change) => void): Promise<void> {
    await store.change(work)
    await delivery.deliver()
  }

  function buyerOf(change: Change, id: string) {
    const known = customerOf(change, id)
    if (known) return known
    const buyer = actions.addCustomer(change, { externalId: id, email: emailOf(id), name: null })
    actions.sendState(change, buyer)
    return buyer
  }

  const methods: Record<string, (args: unknown[]) => Promise<unknown>> = {
    benefit: ([name, options]) =>
      store.change(({ data }) => {
        const benefit = oneOf(
          "benefit",
          "the benefits of polar.products",
          catalog.names.flatMap((p) => catalog.sold(p)!.benefits),
          name,
        )
        data.files = data.files?.filter((f) => f.benefit !== benefit)
        if (isObject(options) && Array.isArray(options.files)) {
          data.licenses = data.licenses?.filter((rule) => rule.benefit !== benefit)
          data.files ??= []
          for (const file of options.files) {
            if (!isObject(file) || typeof file.text !== "string")
              throw new Wrong("benefit", "files with a name and text", options)
            data.files.push({
              id: crypto.randomUUID(),
              benefit,
              name: text("benefit: file name", file.name),
              text: file.text,
            })
          }
          return
        }
        if (!isObject(options) || !isObject(options.license)) throw new Wrong("benefit", "license options", options)
        const { activations, usage } = options.license
        if (activations !== undefined && (!isCount(activations) || !activations))
          throw new Wrong("benefit: activations", "a positive integer", activations)
        if (usage !== undefined && !isCount(usage)) throw new Wrong("benefit: usage", "a nonnegative integer", usage)
        data.licenses = (data.licenses ?? []).filter((rule) => rule.benefit !== benefit)
        data.licenses.push({ benefit, limit: activations ?? null, allowed: usage ?? null })
      }),
    pay: ([customer, product, options]) =>
      act((change) => {
        const { tax = 0, grant, quantity }: Record<string, unknown> = isObject(options) ? options : {}
        const id = text("pay: customer", customer)
        const name = oneOf("pay: product", "polar.products", catalog.names, product)
        if (!isCount(tax)) throw new Wrong("pay: tax", "a whole number of cents", tax)
        const item = catalog.sold(name)!
        if (grant !== undefined && (grant !== false || item.interval))
          throw new Wrong("pay: grant", "false for a one-time product, otherwise omitted", grant)
        if (quantity !== undefined && (!item.per || !isCount(quantity) || quantity < 1 || quantity > 300))
          throw new Wrong("pay: quantity", "1 to 300 for a counted product", quantity)
        actions.buy(change, buyerOf(change, id), item, { quantity, tax, grant: grant !== false })
      }),

    endTrial: ([customer, product]) =>
      act((change) => {
        const id = text("endTrial: customer", customer)
        const name = oneOf("endTrial: product", "polar.products", catalog.names, product)
        const plan = catalog.sold(name)!
        if (!plan.interval) throw new Wrong("endTrial: product", "a product with an interval", name)
        actions.buy(change, buyerOf(change, id), plan, { endedTrial: true })
      }),

    renew: ([customer]) =>
      act((change) => {
        for (const row of subscriptionsOf(change, "renew", customer))
          if (row.status === "paused") {
            if (row.resumesAt && Date.parse(row.resumesAt) <= Date.parse(change.now()))
              actions.resumePaused(change, row, row.resumesAt)
          } else if (row.status !== "active" && row.status !== "trialing") actions.payOpen(change, row)
          else actions.renew(change, row)
      }),

    failPayment: ([customer]) =>
      act((change) => {
        for (const row of subscriptionsOf(change, "failPayment", customer)) {
          if (row.status !== "active") continue
          if ((row.cancelAtPeriodEnd || row.pauseAtPeriodEnd) && !row.awaitingCharge) actions.renew(change, row)
          else actions.failRenewal(change, row)
        }
      }),

    cancel: ([customer, options]) =>
      act((change) => {
        const now = isObject(options) && options.now === true
        for (const row of subscriptionsOf(change, "cancel", customer))
          if (now || row.status === "trial_ended" || row.status === "paused") actions.cancelNow(change, row)
          else if (!row.cancelAtPeriodEnd) actions.cancelAtEnd(change, row)
      }),

    dispute: ([customer, product, status]) =>
      act((change) => {
        const buyer = customerOf(change, text("dispute: customer", customer))
        const row = change.data.orders.findLast(
          (order) =>
            order.customer === buyer?.id && order.product === product && order.paid && order.refunded < order.amount,
        )
        if (!row) throw new Wrong("dispute: product", "a paid order", product)
        const stages = POLAR_FIELDS.values.DisputeStatus
        const stage = stages.find((s) => s === status)
        if (!stage) throw new Wrong("dispute: status", list(stages), status)
        actions.dispute(change, row, stage)
      }),
    refund: ([customer, product, options]) =>
      act((change) => {
        const { amount, revoke }: Record<string, unknown> = isObject(options) ? options : {}
        const id = text("refund: customer", customer)
        const name = text("refund: product", product)
        const buyer = customerOf(change, id)
        const row = change.data.orders.findLast(
          (order) =>
            order.customer === buyer?.id && order.product === name && order.paid && order.refunded < order.amount,
        )
        if (!row) throw new Wrong("refund: product", `one that ${JSON.stringify(id)} has paid`, product)
        if (revoke === true && row.subscription !== null)
          throw new Wrong(
            "refund: revoke",
            "left out for a subscription, whose benefits end when it is cancelled",
            revoke,
          )
        const left = row.amount - row.refunded
        if (amount !== undefined && !(Number.isInteger(amount) && Number(amount) > 0 && Number(amount) <= left))
          throw new Wrong("refund: amount", `a whole number of cents from 1 to ${left}`, amount)
        actions.refund(change, row, amount === undefined ? left : Number(amount), revoke === true)
      }),

    deliver: () => delivery.deliver(),

    holdWebhooks: () =>
      store.change(({ data }) => {
        data.held = true
      }),

    async releaseWebhooks([options]) {
      const { twice, reversed, drop }: Record<string, unknown> = isObject(options) ? options : {}
      const waiting = await store.change(({ data }) => {
        const webhooks = data.webhooks
        data.held = false
        if (drop === true) data.webhooks = []
        return drop === true ? [] : webhooks
      })
      const ordered = reversed === true ? waiting.toReversed() : waiting
      await delivery.sendAll(twice === true ? [...ordered, ...ordered] : ordered)
    },

    usage: ([customer, meter]) =>
      store.change(({ data }) =>
        usedUnits(
          data,
          text("usage: customer", customer),
          oneOf("usage: meter", "polar.meters", catalog.meters, meter),
        ),
      ),

    fail: ([status]) =>
      store.change(({ data }) => {
        if (status !== null && !(Number.isInteger(status) && Number(status) >= 400 && Number(status) <= 599))
          throw new Wrong("fail: status", "a status from 400 to 599, or null", status)
        data.failure = status === null ? null : Number(status)
      }),

    lag: ([options]) =>
      store.change(({ data }) => {
        const { payment = 0, state = 0 }: Record<string, unknown> = isObject(options) ? options : {}
        if (!isCount(payment)) throw new Wrong("lag: payment", "a whole number of answers", payment)
        if (!isCount(state)) throw new Wrong("lag: state", "a whole number of answers", state)
        data.lag = { payment, state }
      }),

    answer: ([method, path, body]) =>
      store.change(({ data }) => {
        const key = text("answer: method", method) + " " + text("answer: path", path)
        data.answers ??= {}
        data.answers[key] = body ?? null
      }),
    /** The customers are deleted as Polar deletes one, so that the app's copy is empty too, and nothing of them is kept. */
    async reset() {
      await store.change((change) => {
        const { data } = change
        data.webhooks = []
        delete data.answers
        delete data.licenses
        delete data.files
        data.sent = []
        data.held = false
        data.failure = null
        data.lag = { payment: 0, state: 0 }
        data.stale = []
        for (const customer of data.customers) if (customer.deletedAt === null) actions.remove(change, customer, false)
        for (const rows of [data.customers, data.checkouts, data.sessions, data.subscriptions, data.orders, data.usage])
          rows.length = 0
      })
      await delivery.deliver()
    },
  }

  /** Does what the JSON of a `fakePolar` call asks: `{ method, args }`. */
  return async (call: unknown): Promise<ControlAnswer> => {
    const { method, args }: Record<string, unknown> = isObject(call) ? call : {}
    const run = typeof method === "string" && Object.hasOwn(methods, method) ? methods[method]! : undefined
    if (!run || !Array.isArray(args))
      return {
        problem: { subject: "fakePolar", expected: `one of ${Object.keys(methods).join(", ")}`, shown: String(method) },
      }
    try {
      return { result: (await run(args)) ?? null }
    } catch (error) {
      if (error instanceof Wrong) return { problem: error.problem }
      throw error
    }
  }
}
