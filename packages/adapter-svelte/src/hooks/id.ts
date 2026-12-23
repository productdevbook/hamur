import { getContext } from "svelte"
import { requireApp } from "hamur/adapter"
import type { Ids } from "../contexts.ts"
import { IDS_KEY, nextId } from "../contexts.ts"
import { HAMUR_E4202 } from "../diagnostics/HAMUR_E4202.ts"

export function useId(): string {
  const ids = getContext<Ids | undefined>(IDS_KEY)
  if (!ids) requireApp("useId", HAMUR_E4202)
  return nextId(ids)
}
