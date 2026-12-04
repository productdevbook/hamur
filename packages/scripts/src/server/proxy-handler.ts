/// <reference path="../env.d.ts" />
import proxy from "#hamur/scripts/proxy"
import { defineHandler } from "hamur/server"
import { createCollectionProxy } from "./proxy.ts"

const forward = createCollectionProxy({ vendors: proxy.vendors })

export const scriptsCollectionProxy = defineHandler({
  route: "/_hamur/scripts/p/**:path",
  method: "*",
  raw: true,
  handler: (_, { event }) => forward(event),
})
