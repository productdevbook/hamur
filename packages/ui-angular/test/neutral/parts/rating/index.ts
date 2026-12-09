import { RatingClear, RatingItem, RatingRoot, RatingValue } from '../../../../src/rating'
import type { PartDef } from '../../renderer'

const part = (directive: PartDef['directive'], tag: string, outputs: PartDef['outputs'] = {}) =>
  ({ kind: 'part', directive, tag, outputs }) satisfies PartDef

export const Rating = {
  Root: part(RatingRoot, 'div', {
    onValueChange: ['valueChange', (event) => [event.value, event.details]],
    onPreviewValueChange: ['previewValueChange', (event) => [event.value, event.details]],
  }),
  Item: part(RatingItem, 'span'),
  Clear: part(RatingClear, 'button'),
  Value: part(RatingValue, 'span'),
}
