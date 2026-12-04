import type { FixResult, SourceFile } from "./types.ts"

/** The fix of each deprecation id that has one, keyed by id; `scripts/check-deprecations.ts` asks for the id's row on the deprecations page. */
export const fixes: Record<string, (file: SourceFile) => FixResult> = {}
