import { converter, mount } from '../adapter'

/** The browser suites that drive real pointer input render through `vitest-browser-react`. */
export const render = (element: unknown) => mount(() => converter.node(element as any))

/** The test helpers destroy every mounted application after each test. */
export async function cleanup() {}
