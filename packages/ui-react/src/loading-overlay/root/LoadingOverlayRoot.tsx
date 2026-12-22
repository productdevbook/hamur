'use client'
import * as React from 'react'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { loadingOverlayPrimitive, loadingOverlayTags } from '@hamur/ui-dom/loading-overlay'
import type {
  LoadingOverlayBlockedChangeEventDetails,
  LoadingOverlayBlockedChangeReason,
  LoadingOverlayLabels,
  LoadingOverlayState as CoreLoadingOverlayState,
} from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { createParts, usePart } from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'

function Status(props: { instance: AnyInstance }) {
  return usePart(props.instance, 'status', {}, 'div')
}

const loadingOverlayRoot: RootCapability = (instance, _options, props) => ({
  props: {
    ...props,
    children: (
      <React.Fragment>
        {props.children as React.ReactNode}
        <Status instance={instance} />
      </React.Fragment>
    ),
  },
})

export const loadingOverlayParts = createParts(
  loadingOverlayPrimitive,
  loadingOverlayTags,
  loadingOverlayRoot,
)

const Root = loadingOverlayParts.Root

const subscribe = () => () => {}
const onClient = () => false
const onServer = () => true

/**
 * Holds a region and the overlay over it while the region is busy, and has focus while the region
 * it was in is blocked. Position it, so the Overlay can cover it.
 * Renders a `<div>` element, with the status region as its last child.
 */
export const LoadingOverlayRoot = function LoadingOverlayRoot(props: LoadingOverlayRoot.Props) {
  const hydrating = React.useSyncExternalStore(subscribe, onClient, onServer)
  return <Root {...(props as object)} {...({ hydrating } as object)} />
} as unknown as React.ForwardRefExoticComponent<
  Omit<LoadingOverlayRoot.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface LoadingOverlayRootState extends CoreLoadingOverlayState {}

export type { LoadingOverlayBlockedChangeEventDetails, LoadingOverlayLabels }
export type LoadingOverlayBlockedChangeEventReason = LoadingOverlayBlockedChangeReason

type LoadingOverlayFocusOption =
  | boolean
  | React.RefObject<HTMLElement | null>
  | (() => boolean | HTMLElement | null | void)

export interface LoadingOverlayRootProps extends BaseUIComponentProps<
  'div',
  LoadingOverlayRootState
> {
  /**
   * Whether the region is busy. The component never changes it.
   * @default false
   */
  loading?: boolean | undefined
  /**
   * The milliseconds before the overlay shows and the region is blocked. A shorter load shows
   * nothing; `0` blocks at once.
   * @default 200
   */
  delay?: number | undefined
  /**
   * The milliseconds the overlay stays once shown.
   * @default 500
   */
  minDuration?: number | undefined
  /** The announced texts, in English by default. An empty text announces nothing. */
  labels?: Partial<LoadingOverlayLabels> | undefined
  /**
   * Determines the element to focus when the region is given back, when focus was in it or is in
   * the Overlay: the element that was focused by default, `false` to leave focus on the Root.
   */
  finalFocus?: LoadingOverlayFocusOption | undefined
  /**
   * Event handler called when the region is blocked and when it is given back. On `false` its
   * controls can be focused already.
   */
  onBlockedChange?:
    | ((blocked: boolean, eventDetails: LoadingOverlayBlockedChangeEventDetails) => void)
    | undefined
}

export namespace LoadingOverlayRoot {
  export type State = LoadingOverlayRootState
  export type Props = LoadingOverlayRootProps
  export type BlockedChangeEventReason = LoadingOverlayBlockedChangeEventReason
  export type BlockedChangeEventDetails = LoadingOverlayBlockedChangeEventDetails
  export type Labels = LoadingOverlayLabels
}
