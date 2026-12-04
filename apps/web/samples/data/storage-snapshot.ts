import { restoreSnapshot, snapshot, useStorage } from "hamur/server"

export async function backup() {
  const copy = await snapshot(useStorage("data"), "users")
  await restoreSnapshot(useStorage("data"), copy, "users-backup")
  return Object.keys(copy).length
}
