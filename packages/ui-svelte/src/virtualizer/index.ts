export { default as Virtualizer } from './parts/VirtualizerRoot.svelte'
export type {
  VirtualizerProps,
  VirtualizerState,
  VirtualizerActions,
  VirtualizerItemProps,
  VirtualizerGroup,
  VirtualizerGroupHeaderProps,
} from './types'
export type {
  VirtualizerScrollToIndexOptions,
  VirtualizerActiveItem,
  VirtualizerSnapshot,
} from '@hamur/ui-core'

export * as VirtualizerDataAttributes from './VirtualizerDataAttributes'
export * as VirtualizerCssVars from './VirtualizerCssVars'
