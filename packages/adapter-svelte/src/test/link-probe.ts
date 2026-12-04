import type { LinkSlot } from "../index.ts"

export const probe: { slot?: LinkSlot } = {}

export function keep(slot: LinkSlot): LinkSlot {
  probe.slot = slot
  return slot
}
