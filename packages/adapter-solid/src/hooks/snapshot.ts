import { onSettled } from "solid-js"
import type { SnapshotOptions } from "hamur/adapter"
import { registerSnapshot } from "hamur/adapter"

export const useSnapshot = <T>(key: string, options: SnapshotOptions<T>): void =>
  onSettled(() => registerSnapshot(key, options))
