/// <reference path="../env.d.ts" />
import client from "#hamur/content/client"
import { definePlugin } from "hamur/app"
import { queryCollection } from "../query.ts"
import { setPageSource } from "./page-source.ts"

export default definePlugin(() =>
  setPageSource({
    query: (name) => queryCollection(name as never) as never,
    types: Object.fromEntries(Object.entries(client.collections).map(([name, { type }]) => [name, type])),
    ...(client.raw === undefined ? {} : { rawBase: client.raw }),
  }),
)
