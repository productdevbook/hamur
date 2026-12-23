import { defineModule, type HamurContext } from "hamur/kit"
import { setupPolar } from "./build/setup.ts"
import { resolveOptions, type ResolvedPolarOptions } from "./options.ts"
import type { PolarConfig } from "./types.ts"

/** The checked options of each context, for `hamur polar`. */
export const resolvedOptions = new WeakMap<HamurContext, ResolvedPolarOptions>()

export default defineModule<PolarConfig>({
  meta: { name: "polar" },
  setup(input, hamur) {
    const options = resolveOptions(input)
    resolvedOptions.set(hamur, options)
    setupPolar(options, hamur)
  },
})
