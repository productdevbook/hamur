import { converter, mount } from '../adapter.svelte'

/**
 * The browser suites that drive real pointer input render through `vitest-browser-react`, whose
 * real module mounts a React root (`react-dom/client`). Here the element mounts as a Svelte tree.
 */
export const render = (element: unknown) => mount(() => converter.node(element as any))

/** The test helpers unmount every mounted tree after each test. */
export async function cleanup() {}
