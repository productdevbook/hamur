import { useDatabase } from "../server/index.ts"
import { dbStorageDriver, type DbStorageDriver, type DbStorageOptions } from "./driver.ts"

/** The storage driver of a `dbStorage({ connection?, table? })` mount, given the mount's name; the connection opens at the mount's first use. */
export default function db(options: DbStorageOptions = {}, mount?: string): DbStorageDriver {
  return dbStorageDriver(() => useDatabase(options.connection ?? "default"), options, mount)
}
