import { converter, mount } from '../adapter'

/** The browser suites that drive real pointer input render through `vitest-browser-react`. */
export const render = (element: unknown) => mount(() => converter.node(element as any))

/** The test helpers unmount every tree after each test. */
export async function cleanup() {}
