import { UTApi, UTFile } from "uploadthing/server"
import { implementStorageDriver } from "hamur/server"

export default implementStorageDriver((options: { token?: string }) => {
  const api = new UTApi({ token: options.token })
  const urlOf = async (key: string) => (await api.getFileUrls(key, { keyType: "customId" })).data[0]?.url
  const everyKey = async () => {
    const keys: string[] = []
    for (let offset = 0; ; offset += 500) {
      const { files, hasMore } = await api.listFiles({ limit: 500, offset })
      for (const file of files) if (file.customId && file.status === "Uploaded") keys.push(file.customId)
      if (!hasMore) return keys
    }
  }
  const under = (prefix: string, keys: string[]) =>
    keys.filter((key) => !prefix || key === prefix || key.startsWith(prefix.endsWith(":") ? prefix : `${prefix}:`))

  return {
    async getItem(key) {
      const url = await urlOf(key)
      const response = url ? await fetch(url) : undefined
      return response?.ok ? new Uint8Array(await response.arrayBuffer()) : undefined
    },
    async setItem(key, value, expires) {
      if (expires) throw new TypeError("The UploadThing driver keeps files without an expiry; do not pass a ttl")
      await api.deleteFiles(key, { keyType: "customId" })
      await api.uploadFiles(new UTFile([value as BlobPart], key, { customId: key }))
    },
    async hasItem(key) {
      return (await urlOf(key)) !== undefined
    },
    async removeItem(key) {
      await api.deleteFiles(key, { keyType: "customId" })
    },
    async getKeys(prefix) {
      return under(prefix, await everyKey())
    },
    async clear(prefix) {
      const keys = under(prefix, await everyKey())
      if (keys.length) await api.deleteFiles(keys, { keyType: "customId" })
    },
  }
})
