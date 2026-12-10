import Provider from './ToolbarRootContextProvider.svelte'

export { useToolbarRootContext } from '../../../src/toolbar/context'

/** The upstream conformance tests wrap a part in the context provider: the Svelte context here. */
export const ToolbarRootContext = { Provider }
