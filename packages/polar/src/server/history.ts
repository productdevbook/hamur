import { isActionFailure, isHamurError, type HamurEvent } from "hamur/server"
import type { DisputeStatus } from "../events.ts"
import { listValues } from "./event-rows.ts"
import type { ProductName } from "../index.ts"
import type { Access, Who } from "./access.ts"
import { orderOf } from "./orders.ts"
import type { createPortal } from "./portal.ts"
import { isMissing, refused, unreadable } from "./request.ts"
import type { Shop } from "./shop.ts"
import { isObject } from "./state.ts"

const statuses = ["paid", "pending", "partially_refunded", "refunded", "void"] as const
const uuid = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i
export interface Order {
  id: string
  number: string | null
  product: ProductName
  title: string
  status: (typeof statuses)[number]
  reason: string
  amount: number
  tax: number
  currency: string
  refunded: number
  dispute: DisputeStatus | null
  refundable: number
  quantity: number | null
  subscription: string | null
  createdAt: string
  invoice: string | null
}

type Owner = { id: string; polarId?: string }
type Page = { items: Order[]; page: number; perPage: number; total: number; pages: number }

export function createHistory(
  shop: Shop,
  access: Pick<Access, "asked">,
  portal: ReturnType<typeof createPortal>,
  limit: (event: HamurEvent, id: string) => Promise<void>,
) {
  const { call, names, baseURL } = shop
  const prefix = baseURL.replace(/\/+$/, "") + "/_hamur/polar/invoice/"

  async function describe(
    data: unknown,
    owner: Owner,
    namesById = new Map<string, string | null>(),
  ): Promise<Order | undefined> {
    const row = orderOf(data)
    if (!row || !isObject(data) || !uuid.test(row.id)) throw unreadable("answered with an incomplete order")
    if (
      row.customer.deleted ||
      row.customer.externalId !== owner.id ||
      (owner.polarId && row.customer.id !== owner.polarId)
    )
      return
    if (!row.product) return
    if (!namesById.has(row.product)) namesById.set(row.product, await shop.externalIdOf(row.product))
    const product = namesById.get(row.product)
    if (!product || !Object.hasOwn(names.products, product) || data.status === "draft") return
    const status = statuses.find((s) => s === data.status)
    if (
      !status ||
      typeof data.refundable_amount !== "number" ||
      !isObject(data.product) ||
      typeof data.product.name !== "string"
    )
      throw unreadable("answered with an incomplete order")
    const { id, createdAt, amount, tax, refunded, currency, reason, subscription } = row
    return {
      id,
      number: typeof data.invoice_number === "string" ? data.invoice_number : null,
      product: product as ProductName,
      title: data.product.name,
      status,
      reason,
      amount,
      tax,
      currency,
      refunded,
      dispute: null,
      refundable: data.refundable_amount,
      quantity: row.quantity ?? null,
      subscription,
      createdAt,
      invoice: status === "pending" || status === "void" ? null : prefix + id,
    }
  }

  async function getOrders(who: Who, options: { page?: number; perPage?: number } = {}): Promise<Page> {
    const page = Number.isSafeInteger(options.page) && options.page! > 0 ? options.page! : 1
    const perPage = Number.isSafeInteger(options.perPage) && options.perPage! > 0 ? Math.min(options.perPage!, 100) : 20
    const empty = { items: [], page, perPage, total: 0, pages: 0 }
    const buyer = "request" in who ? await shop.buyer(who) : undefined
    const owner = buyer ? { id: buyer.id, polarId: buyer.linked?.polarId } : await access.asked("getOrders", who)
    const products = Object.keys(names.products)
    if (!owner || !products.length) return empty
    const path = "/v1/orders/"
    const customer = owner.polarId ? { customer_id: owner.polarId } : { external_customer_id: owner.id }
    const answer = await call("GET", path, {
      query: {
        ...customer,
        external_product_id: products,
        status: [...statuses],
        sorting: "-created_at",
        page,
        limit: perPage,
      },
    })
    if (!answer.ok) throw refused("GET", path, answer)
    const data = answer.data
    if (
      !isObject(data) ||
      !Array.isArray(data.items) ||
      !isObject(data.pagination) ||
      typeof data.pagination.total_count !== "number" ||
      typeof data.pagination.max_page !== "number"
    )
      throw unreadable("answered without an order list")
    const items: Order[] = []
    const namesById = new Map<string, string | null>()
    for (const entry of data.items) {
      const item = await describe(entry, owner, namesById)
      if (item) items.push(item)
    }
    for (let i = 0; i < items.length; i += 90) {
      const orders = new Map(items.slice(i, i + 90).map((item) => [item.id, item]))
      const rows = await shop.database().sql<{
        order_id: string
        status: DisputeStatus
      }>`select order_id,status from polar_disputes where server=${shop.server} and order_id in (${listValues([...orders.keys()])}) order by as_of`
      for (const row of rows) {
        const item = orders.get(row.order_id)!
        item.dispute = row.status
        if (row.status !== "won") item.refundable = 0
      }
    }
    return { items, page, perPage, total: data.pagination.total_count, pages: data.pagination.max_page }
  }

  async function invoice(event: HamurEvent, id: string): Promise<Response> {
    const headers = new Headers({ "cache-control": "private, no-store", "referrer-policy": "no-referrer" })
    const missing = () => new Response(null, { status: 404, headers })
    const go = (url: string) => {
      headers.set("location", url)
      return new Response(null, { status: 302, headers })
    }
    let buyer
    try {
      buyer = await shop.buyer(event)
    } catch (error) {
      if (isHamurError(error) && error.status === 401) return go(shop.addressOf(event, shop.redirect.account))
      throw error
    }
    await limit(event, buyer.id)
    if (!uuid.test(id)) return missing()
    const path = "/v1/orders/" + id.toLowerCase()
    const answer = await call("GET", path)
    if (!answer.ok) {
      if (isMissing(answer)) return missing()
      throw refused("GET", path, answer)
    }
    const order = await describe(answer.data, { id: buyer.id, polarId: buyer.linked?.polarId })
    if (!order?.invoice || order.id !== id.toLowerCase()) return missing()
    const url = path + "/invoice"
    if (isObject(answer.data) && answer.data.is_invoice_generated === false) {
      const made = await call("POST", url)
      if (!made.ok) {
        if (made.type === "MissingInvoiceBillingDetails") {
          const redirect = await portal.openPortal(event)
          return isActionFailure(redirect) ? missing() : go(redirect.to)
        }
        if (isMissing(made)) return missing()
        throw refused("POST", url, made)
      }
    }
    for (const wait of [0, 1000, 1000, 2000]) {
      if (wait) await shop.sleep(wait)
      const result = await call("GET", url)
      if (result.ok) {
        if (!isObject(result.data) || typeof result.data.url !== "string" || !/^https?:\/\//.test(result.data.url))
          throw unreadable("answered without an invoice URL")
        return go(result.data.url)
      }
      if (isMissing(result)) return missing()
      if (result.status !== 404 || result.type !== "InvoiceDoesNotExist") throw refused("GET", url, result)
    }
    headers.set("retry-after", "5")
    return new Response(null, { status: 503, headers })
  }
  return { getOrders, invoice }
}
