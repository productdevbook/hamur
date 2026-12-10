import { RatingDisplayItem, RatingDisplayRoot } from '../../../../src/rating-display'
import type { PartDef } from '../../renderer'

const part = (directive: PartDef['directive'], tag: string) =>
  ({ kind: 'part', directive, tag, outputs: {} }) satisfies PartDef

export const RatingDisplay = {
  Root: part(RatingDisplayRoot, 'div'),
  Item: part(RatingDisplayItem, 'span'),
}
