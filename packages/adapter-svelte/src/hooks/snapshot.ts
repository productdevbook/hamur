import { onMount } from "svelte"
import type { SnapshotOptions } from "hamur/adapter"
import { registerSnapshot } from "hamur/adapter"

export const useSnapshot = <T>(key: string, options: SnapshotOptions<T>): void =>
  onMount(() => registerSnapshot(key, options))
