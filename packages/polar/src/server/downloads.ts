import type { HamurEvent } from "hamur/server"
import type { BenefitName } from "../index.ts"
import type { Access, Who } from "./access.ts"
import { callPolar, refused, unreadable, type PolarAccess } from "./request.ts"
import type { Shop } from "./shop.ts"
import { isObject } from "./state.ts"

export interface Download {
  id: string
  benefit: BenefitName
  name: string
  type: string
  size: number
  version: string | null
  checksum: string | null
  url: string
}
type Buyer = NonNullable<Awaited<ReturnType<Access["grants"]>>>
const uuid = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i
const sessions = "/v1/customer-sessions/"
const list = "/v1/customer-portal/downloadables/"
const broken = () => unreadable("answered without the requested downloadable files")

export function createDownloads(
  shop: Shop,
  access: Pick<Access, "grants">,
  polar: PolarAccess,
  limit: (event: HamurEvent, id: string) => Promise<void>,
) {
  const prefix = shop.baseURL.replace(/\/+$/, "") + "/_hamur/polar/download/"
  async function* files({ grants, payer: primary }: Buyer) {
    const groups = new Map<string, { payer: string; member: string; benefits: Map<string, BenefitName> }>()
    for (const { payer = primary, benefitId, member, benefit } of grants) {
      if (!benefitId || !member) continue
      const key = JSON.stringify([payer, member])
      if (!groups.has(key)) groups.set(key, { payer, member, benefits: new Map() })
      groups.get(key)!.benefits.set(benefitId, benefit as BenefitName)
    }
    for (const { payer, member, benefits } of groups.values()) {
      const session = await shop.call("POST", sessions, { body: { external_customer_id: payer, member_id: member } })
      if (!session.ok) {
        if (session.status === 404 || session.status === 422) continue
        throw refused("POST", sessions, session)
      }
      const token = isObject(session.data) && session.data.token
      if (typeof token !== "string" || !/^[\x21-\x7e]+$/.test(token)) throw broken()
      for (let page = 1; ; page++) {
        const answer = await callPolar(
          polar,
          "GET",
          list,
          { query: { benefit_id: [...benefits.keys()], limit: 100, page } },
          undefined,
          token,
        )
        if (!answer.ok) throw refused("GET", list, answer)
        const data = answer.data
        if (
          !isObject(data) ||
          !Array.isArray(data.items) ||
          !isObject(data.pagination) ||
          typeof data.pagination.max_page !== "number" ||
          !Number.isSafeInteger(data.pagination.max_page)
        )
          throw broken()
        for (const row of data.items) {
          if (!isObject(row) || typeof row.benefit_id !== "string") throw broken()
          const benefit = benefits.get(row.benefit_id)
          if (!benefit) continue
          const f = row.file
          if (
            !isObject(f) ||
            typeof f.id !== "string" ||
            !uuid.test(f.id) ||
            typeof f.name !== "string" ||
            typeof f.mime_type !== "string" ||
            typeof f.size !== "number" ||
            !(f.version === null || typeof f.version === "string") ||
            !(f.checksum_sha256_hex === null || typeof f.checksum_sha256_hex === "string")
          )
            throw broken()
          const file: Download = {
            id: f.id,
            benefit,
            name: f.name,
            type: f.mime_type,
            size: f.size,
            version: f.version,
            checksum: f.checksum_sha256_hex,
            url: prefix + f.id,
          }
          yield { file, download: f.download }
        }
        if (page >= data.pagination.max_page) break
        if (!data.items.length) throw broken()
      }
    }
  }
  async function getDownloads(who: Who): Promise<Download[]> {
    const buyer = await access.grants("getDownloads", who)
    const result = new Map<string, Download>()
    if (buyer) for await (const { file } of files(buyer)) result.set(file.id, file)
    return [...result.values()]
  }
  async function download(event: HamurEvent, id: string) {
    const headers = new Headers({ "cache-control": "private, no-store", "referrer-policy": "no-referrer" })
    const go = (url: string) => {
      headers.set("location", url)
      return new Response(null, { status: 302, headers })
    }
    const buyer = await access.grants("getDownloads", event)
    if (!buyer) return go(shop.addressOf(event, shop.redirect.account))
    await limit(event, JSON.stringify([buyer.account, buyer.member]))
    if (uuid.test(id))
      for await (const { file, download } of files(buyer)) {
        if (file.id !== id) continue
        if (
          !isObject(download) ||
          typeof download.url !== "string" ||
          !URL.canParse(download.url) ||
          (download.headers !== undefined && (!isObject(download.headers) || Object.keys(download.headers).length))
        )
          throw broken()
        const target = new URL(download.url)
        if (
          target.username ||
          target.password ||
          (target.protocol !== "https:" && !(polar.server === "fake" && target.protocol === "http:"))
        )
          throw broken()
        return go(target.href)
      }
    return new Response(null, { status: 404, headers })
  }
  return { getDownloads, download }
}
