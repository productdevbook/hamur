import { defineHandler } from "hamur/server"
import { useBlob } from "@hamur/blob/server"
import { requireUser } from "./blob-auth.ts"

export const file = defineHandler({
  method: "GET",
  route: "/files/**:pathname",
  raw: true,
  async handler({ pathname }: { pathname: string[] }, { event }) {
    await requireUser(event)
    return useBlob().serve(event, pathname.join("/"), { cacheControl: "private, max-age=60" })
  },
})
