import { devError } from './dev'
import type { AttrEvaluator } from './part'
import type { AttrNames } from './types'

/** A `names` escape: its record, written only for the names it declared. */
export const evaluateNames: AttrEvaluator = (out, name, entry, owner, state, options, props) => {
  const declared = (entry as AttrNames)['~names']
  const record = (entry as AttrNames).compute(state, options, props)
  if (process.env.NODE_ENV !== 'production') {
    for (const key in record) {
      if (!declared.includes(key)) {
        devError(
          owner.name,
          `the escape "${name}" wrote "${key}", which its \`names\` do not declare.`,
        )
      }
    }
  }
  for (const key of declared) out[key] = record[key]
}
