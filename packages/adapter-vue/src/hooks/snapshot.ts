import type { SnapshotOptions } from "hamur/adapter"
import { registerSnapshot } from "hamur/adapter"
import { whileMounted } from "./shared.ts"

export function useSnapshot<T>(key: string, options: SnapshotOptions<T>): void {
  whileMounted(() => registerSnapshot(key, options))
}
