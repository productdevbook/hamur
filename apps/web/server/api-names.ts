import { queryCollection } from "@hamur/content/server"
import type { PageEntry } from "@hamur/content"
import type { MdElement } from "hamur/markdown"
import { defineHandler } from "hamur/server"
import { namesIn } from "../lib/api-names.ts"
import { childrenOf } from "../lib/ast.ts"

const START = "/api-reference/"

/** The public names on each page of the API reference, which the search and the reference load. */
export const apiNames = defineHandler({
  route: "/api-names.json",
  method: "GET",
  async handler(_, { event }) {
    const pages = await queryCollection<PageEntry>(event, "docs")
      .select("path", "body")
      .where("path", "LIKE", `${START}%`)
      .all()
    return Object.fromEntries(
      pages.flatMap(({ path, body }) => {
        const names = namesIn(childrenOf(body as unknown as MdElement))
        return names.length ? [[path.slice(START.length), names]] : []
      }),
    )
  },
})
