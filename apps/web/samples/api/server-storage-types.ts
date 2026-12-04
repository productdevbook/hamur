import { useStorage } from "hamur/server"
import type { SetItemOptions, Storage, StorageDriver } from "hamur/server"

const options: SetItemOptions = { ttl: 30 }

export async function remember(kv: Storage, key: string) {
  await kv.setItem(key, { seen: true }, options)
  await kv.setItemRaw(`${key}:raw`, new TextEncoder().encode("bytes"))
  return (await kv.hasItem(key)) && (await kv.getItemRaw(`${key}:raw`)) !== undefined
}

export const driver = (storage: StorageDriver) => storage.getKeys("")
export const session = useStorage("session")
