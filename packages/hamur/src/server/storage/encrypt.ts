import { openBytes, sealBytes, SEALED_OVERHEAD } from "../session.ts"
import type { StorageDriver } from "./index.ts"

const INFO = new TextEncoder().encode("hamur-storage")
const encoder = new TextEncoder()

/** `<key>$` metadata stays plain, as keys and expiry do, so the storage handler can check a record it is sent. */
const isMetadata = (key: string) => key.endsWith("$")

/** Seals every value under `passwords` (the first seals, each opens), bound to its mount and key; a value that does not open reads as `undefined` and calls `failed`. No `increment`: a sealed number is not the driver's. */
export function encryptedDriver(
  mount: string,
  driver: StorageDriver,
  passwords: readonly string[],
  failed: (key: string) => void,
): StorageDriver {
  const boundTo = (key: string) => encoder.encode(`${mount}\0${key}`)
  const seal = (key: string, value: Uint8Array) =>
    isMetadata(key) ? value : sealBytes(value, passwords, INFO, boundTo(key))
  const open = async (key: string, bytes: Uint8Array | undefined): Promise<Uint8Array | undefined> => {
    if (bytes === undefined || isMetadata(key)) return bytes
    const plain = await openBytes(bytes, passwords, INFO, boundTo(key))
    if (plain === undefined) failed(key)
    return plain
  }
  const sealed: StorageDriver = {
    getItem: async (key) => open(key, await driver.getItem(key)),
    setItem: async (key, value, expires) => driver.setItem(key, await seal(key, value), expires),
    hasItem: (key) => driver.hasItem(key),
    removeItem: (key) => driver.removeItem(key),
    getKeys: (prefix) => driver.getKeys(prefix),
    clear: (prefix) => driver.clear(prefix),
  }
  if (driver.getItems) {
    const getItems = driver.getItems.bind(driver)
    sealed.getItems = async (keys) => {
      const found = await getItems(keys)
      return Promise.all(found.map((bytes, i) => open(keys[i]!, bytes)))
    }
  }
  if (driver.setItems) {
    const setItems = driver.setItems.bind(driver)
    sealed.setItems = async (items) =>
      setItems(
        await Promise.all(
          items.map(async (item) =>
            item.value === undefined ? item : { ...item, value: await seal(item.key, item.value) },
          ),
        ),
      )
  }
  if (driver.getMeta) {
    const getMeta = driver.getMeta.bind(driver)
    sealed.getMeta = async (key) => {
      const meta = await getMeta(key)
      return meta?.size === undefined ? meta : { ...meta, size: Math.max(0, meta.size - SEALED_OVERHEAD) }
    }
  }
  if (driver.watch) sealed.watch = driver.watch.bind(driver)
  if (driver.dispose) sealed.dispose = driver.dispose.bind(driver)
  return sealed
}
