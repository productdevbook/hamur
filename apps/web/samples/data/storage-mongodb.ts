import { Binary, MongoClient } from "mongodb"
import { implementStorageDriver } from "hamur/server"

interface Entry {
  _id: string
  value: Binary
  expiresAt: Date | null
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

export default implementStorageDriver((options: { url: string; database: string; collection?: string }) => {
  const client = new MongoClient(options.url)
  let ready: ReturnType<typeof open> | undefined
  const open = async () => {
    const collection = client.db(options.database).collection<Entry>(options.collection ?? "hamur_storage")
    await collection.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 })
    return collection
  }
  const entries = () => (ready ??= open())
  const live = { $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] }
  const under = (prefix: string) =>
    !prefix
      ? {}
      : prefix.endsWith(":")
        ? { _id: { $regex: `^${escape(prefix)}` } }
        : { $or: [{ _id: prefix }, { _id: { $regex: `^${escape(prefix)}:` } }] }

  return {
    async getItem(key) {
      const entry = await (await entries()).findOne({ _id: key, ...live })
      return entry ? new Uint8Array(entry.value.buffer) : undefined
    },
    async setItem(key, value, expires) {
      await (
        await entries()
      ).replaceOne(
        { _id: key },
        { value: new Binary(value), expiresAt: expires ? new Date(expires) : null },
        { upsert: true },
      )
    },
    async hasItem(key) {
      return (await (await entries()).countDocuments({ _id: key, ...live }, { limit: 1 })) > 0
    },
    async removeItem(key) {
      await (await entries()).deleteOne({ _id: key })
    },
    async getKeys(prefix) {
      const found = await (await entries()).find({ $and: [live, under(prefix)] }, { projection: { _id: 1 } }).toArray()
      return found.map((entry) => entry._id)
    },
    async clear(prefix) {
      await (await entries()).deleteMany(under(prefix))
    },
    dispose: () => client.close(),
  }
})
