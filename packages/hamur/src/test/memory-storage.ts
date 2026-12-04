import type { HamurContext } from "../build/context.ts"
import { memory } from "../storage/index.ts"

/** Every mount of the resolved `storage` (modules' included) and the default `data` mount use the memory driver; `devStorage` overlays go. */
export function useMemoryStorage(hamur: HamurContext): void {
  const storage: HamurContext["options"]["storage"] = { data: memory() }
  for (const name of Object.keys(hamur.options.storage)) storage[name] = memory()
  // The resolved config is frozen once the modules ran, so the context gets a copy of it.
  hamur.options = { ...hamur.options, storage, devStorage: {} }
}
