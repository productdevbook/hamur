import * as React from 'react'
import { visuallyHidden } from '@hamur/ui-utils/visuallyHidden'
import { RANGE_PRESENTATION_TEXT } from '@hamur/ui-core'

/**
 * A range root's children followed by the hidden `x` that makes NVDA read the label:
 * https://github.com/mui/base-ui/issues/4184
 */
export function withRangePresentation(children: React.ReactNode) {
  return (
    <React.Fragment>
      {children}
      <span role="presentation" style={visuallyHidden}>
        {RANGE_PRESENTATION_TEXT}
      </span>
    </React.Fragment>
  )
}
