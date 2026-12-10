import { getRatingValueText } from '@hamur/ui-core'
import {
  RatingFieldLink,
  isRatingClearNamed,
  ratingModel,
  ratingPrimitive,
  ratingTags,
} from '@hamur/ui-dom/rating'
import { changeEvents } from '../internals/events'
import { groupRoot, isRtl } from '../internals/field'
import { authorLabels } from '../internals/labels'
import { listForm } from '../internals/list-form'
import { defineParts } from '../internals/primitive'
import { fallbackText } from '../internals/text'

const group = groupRoot(RatingFieldLink, { legend: true, scoped: false, groupField: true })

const parts = defineParts(ratingPrimitive, ratingTags, {
  formAssociated: true,
  form: listForm({ slots: ['input'], main: 'input' }),
  parts: {
    root: {
      ...group,
      options: (host) => ({
        direction: isRtl(host) ? 'rtl' : 'ltr',
        ...changeEvents(host, ['previewValue']),
      }),
    },
    item: { options: authorLabels },
    // Clear is named by the author's `aria-label`, `aria-labelledby` or text, else by `labels.clear`.
    clear: {
      options(host) {
        const button = host.firstElementChild ?? host
        const own = authorLabels(button)
        return {
          named: isRatingClearNamed({
            label: own['aria-label'],
            labelledBy: own['aria-labelledby'],
            text: button.textContent,
          }),
        }
      },
    },
    value: fallbackText((view) => getRatingValueText(ratingModel(view.state, view.options))),
  },
})

/**
 * A star rating: `<hamur-rating>`, a radio group of `<hamur-rating-item>` stars, with a
 * `<hamur-rating-clear>` around your `<button>` and a `<hamur-rating-value>` text. The root is
 * form-associated: it submits the value under `name` with no hidden input.
 */
export const Rating = {
  Root: parts.Root,
  Item: parts.Item,
  Clear: parts.Clear,
  Value: parts.Value,
}
