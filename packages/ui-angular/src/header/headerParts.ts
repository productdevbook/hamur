import { HEADER_CSS } from '@hamur/ui-core'
import type { PartHooks } from '../internals/primitive'
import { injectLayerStyle } from '../sticky/stickyParts'

export function injectHeader(_owner?: object): PartHooks {
  return injectLayerStyle(HEADER_CSS)
}
