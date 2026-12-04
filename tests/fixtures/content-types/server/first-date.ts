import {
  getLiveCollection,
  getLiveEntry,
  queryCollection,
  queryCollectionNavigation,
  refreshContent,
} from "@hamur/content/server"
import { defineHandler } from "hamur/server"

export const firstDate = defineHandler({
  route: "/api/first-date",
  method: "GET",
  handler: async (_, { event }) => {
    const first = await queryCollection(event, "blog").first()
    const date: string | undefined = first?.date
    // @ts-expect-error date is a string
    const wrong: number | undefined = first?.date
    // @ts-expect-error nope is no field of blog
    queryCollection(event, "blog").where("nope", "=", 1)
    // @ts-expect-error nope is no collection
    queryCollection(event, "nope")
    // @ts-expect-error nope is no collection
    queryCollectionNavigation(event, "nope")
    const news = await getLiveCollection("news", { section: "world" })
    const newsDate: string | undefined = news.entries?.[0]?.data.date
    const tags: string[] | undefined = news.entries?.[0]?.data.tags
    // @ts-expect-error a section is a string
    await getLiveCollection("news", { section: 1 })
    // @ts-expect-error date is a string
    const wrongDate: number | undefined = news.entries?.[0]?.data.date
    const product = await getLiveEntry("shop", { sku: "a" })
    const price: number | undefined = product.entry?.data.price
    if (product.error) product.error.message.toUpperCase()
    // @ts-expect-error shop's entries are found by sku
    await getLiveEntry("shop", { id: "a" })
    // @ts-expect-error blog is no live collection
    await getLiveCollection("blog")
    await refreshContent({ collections: ["news", "blog"] })
    return { date, wrong, newsDate, tags, wrongDate, price }
  },
})
