/// <reference path="../env.d.ts" />
import options from "#hamur/icon/options"
import { useStorage } from "hamur/server"
import type { IconifyJSON } from "../types.ts"
import { addServerCollection } from "./icons.ts"

let loading: Promise<void> | undefined

async function load(): Promise<void> {
  const storage = useStorage("assets:icons")
  await Promise.all(
    options.serverBundle.map(async (prefix) => {
      const collection = await storage.getItem<IconifyJSON>(`${prefix}.json`)
      if (collection) addServerCollection(prefix, collection)
    }),
  )
}

/** Each collection of the icon server bundle is parsed once per process; the app plugin and the endpoint share the one read. */
export function loadServerCollections(): Promise<void> {
  loading ??= load().catch((error: unknown) => {
    loading = undefined
    throw error
  })
  return loading
}
