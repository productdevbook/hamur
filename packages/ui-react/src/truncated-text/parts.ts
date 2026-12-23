import { truncatedTextPrimitive, truncatedTextTags } from '@hamur/ui-dom/truncated-text'
import { instanceContext, useRootInstance } from '../internals/primitive'
import { anchoredPopupParts } from '../internals/primitive-popup-anchored'

export const parts = anchoredPopupParts(truncatedTextPrimitive, truncatedTextTags, 'TruncatedText')

export const useTruncatedTextInstance = () =>
  useRootInstance(instanceContext(truncatedTextPrimitive), 'TruncatedText')
