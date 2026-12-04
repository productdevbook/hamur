import { implementStorageDriver } from "hamur/server"

export const mapDriver = implementStorageDriver((options: { label?: string } = {}) => {
  const items = new Map<string, { value: Uint8Array; expires?: number }>()
  const live = (key: string) => {
    const item = items.get(key)
    if (item?.expires !== undefined && item.expires <= Date.now()) return undefined
    return item
  }
  const under = (prefix: string, key: string) =>
    !prefix || key === prefix || key.startsWith(prefix.endsWith(":") ? prefix : `${prefix}:`)

  return {
    async getItem(key) {
      return live(key)?.value
    },
    async setItem(key, value, expires) {
      items.set(key, { value, expires })
    },
    async hasItem(key) {
      return live(key) !== undefined
    },
    async removeItem(key) {
      items.delete(key)
    },
    async getKeys(prefix) {
      return [...items.keys()].filter((key) => live(key) && under(prefix, key))
    },
    async clear(prefix) {
      for (const key of [...items.keys()]) if (under(prefix, key)) items.delete(key)
    },
    dispose() {
      items.clear()
      console.log(`${options.label ?? "map"} driver disposed`)
    },
  }
})
