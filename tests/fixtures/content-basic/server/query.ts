import {
  queryCollection as universalQuery,
  queryCollectionItemSurroundings as universalSurroundings,
  queryCollectionNavigation as universalNavigation,
  queryCollectionSearchSections as universalSections,
} from "@hamur/content/query"
import {
  queryCollection,
  queryCollectionItemSurroundings,
  queryCollectionNavigation,
  queryCollectionSearchSections,
} from "@hamur/content/server"
import { defineHandler } from "hamur/server"

export const blogTitles = defineHandler({
  route: "/api/query/blog",
  method: "GET",
  handler: (_, { event }) => queryCollection(event, "blog").select("title").all(),
})

export const authorCount = defineHandler({
  route: "/api/query/authors",
  method: "GET",
  handler: async () => ({
    count: await universalQuery("authors").count(),
    first: await universalQuery("authors").where("name", "LIKE", "a%").first(),
  }),
})

export const docsNavigation = defineHandler({
  route: "/api/query/docs-navigation",
  method: "GET",
  handler: async (_, { event }) => ({
    event: await queryCollectionNavigation(event, "docs"),
    universal: await universalNavigation("docs"),
  }),
})

export const docsSurroundings = defineHandler({
  route: "/api/query/docs-surroundings",
  method: "GET",
  handler: async (_, { event }) => ({
    event: await queryCollectionItemSurroundings(event, "docs", "/docs/api"),
    universal: await universalSurroundings("docs", "/docs/guide/install"),
  }),
})

export const docsSections = defineHandler({
  route: "/api/query/docs-sections",
  method: "GET",
  handler: async (_, { event }) => ({
    event: await queryCollectionSearchSections(event, "docs", { minHeading: "h1", maxHeading: "h1" }),
    universal: await universalSections("docs", { ignoredTags: ["p"] }),
  }),
})

export const noteReadingTimes = defineHandler({
  route: "/api/query/notes",
  method: "GET",
  handler: (_, { event }) => queryCollection(event, "notes").select("readingTime").all(),
})
