import { InjectionToken } from '@angular/core'
import type { Signal } from '@angular/core'
import type { InfiniteScrollSide } from '@hamur/ui-core'

/** What a Sentinel gives the parts inside it: its side. */
export interface InfiniteScrollSentinelContextValue {
  side: Signal<InfiniteScrollSide>
}

export const INFINITE_SCROLL_SENTINEL = new InjectionToken<InfiniteScrollSentinelContextValue>(
  'BaseUiInfiniteScrollSentinel',
)
