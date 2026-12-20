/// <reference path="../env.d.ts" />
import { sessionUser } from "#hamur/content/readers"
import store from "#hamur/content/store"
import { definePlugin } from "hamur/server"
import { setClosedRead } from "../runtime/grant.ts"
import { dbStore, setServerStore } from "../runtime/server-store.ts"
import { createClosedRead } from "./read.ts"

export const installStore = definePlugin(() => {
  setServerStore(store)
  setClosedRead(
    createClosedRead({ sessionUser, mayView: () => dbStore()?.mayView, previewed: () => dbStore()?.previewed }),
  )
})
