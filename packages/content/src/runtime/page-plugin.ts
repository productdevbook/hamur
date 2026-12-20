/// <reference path="../env.d.ts" />
import client from "#hamur/content/client"
import { definePlugin, noteDependency } from "hamur/app"
import { queryCollection } from "../query.ts"
import { createClientQuery } from "./client.ts"
import { setPageSource } from "./page-source.ts"
import { createQuery, queryStore } from "./query.ts"
import { serverStore } from "./server-store.ts"

const closed = Object.keys(client.collections).filter((name) => client.collections[name]!.closed)
const inBrowser = createClientQuery(client, undefined, true)

/** A query of a closed collection for its page, which tells a reader who is signed out from one who may not read it. */
function queryClosed(name: string) {
  noteDependency(`content:${name}`)
  if (!import.meta.server) return inBrowser(name)
  return createQuery((query) => queryStore(serverStore()!, name, query, undefined, { signIn: true }))
}

export default definePlugin(() =>
  setPageSource({
    query: (name) => (closed.includes(name) ? queryClosed(name) : queryCollection(name as never)) as never,
    types: Object.fromEntries(Object.entries(client.collections).map(([name, { type }]) => [name, type])),
    closed,
    ...(client.raw === undefined ? {} : { rawBase: client.raw }),
    ...(client.login === undefined ? {} : { login: client.login }),
  }),
)
