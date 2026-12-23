import { queryCollection } from "@hamur/content/server"
import type { PageEntry } from "@hamur/content"
import { defineHandler } from "hamur/server"
import type { DocPage } from "../lib/article.ts"
import { errorMessage } from "../lib/error-message.ts"

/** The message of each code, which the search field of the error codes page loads. */
export const errorMessages = defineHandler({
  route: "/error-messages.json",
  method: "GET",
  async handler(_, { event }) {
    const pages = await queryCollection<PageEntry>(event, "docs")
      .select("path", "body")
      .where("path", "LIKE", "/errors/%")
      .all()
    return Object.fromEntries(
      pages.flatMap((page) => {
        const message = errorMessage(page as unknown as DocPage)
        return message ? [[page.path.slice("/errors/".length), message]] : []
      }),
    )
  },
})
