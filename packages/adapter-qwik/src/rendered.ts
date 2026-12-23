import { _getDomContainer, _waitUntilRendered } from "@qwik.dev/core/internal"

/** Resolves once Qwik has written what it is rendering in the app at `root` to the page. */
export const rendered = (root: Element): Promise<void> =>
  _waitUntilRendered(_getDomContainer(root.querySelector("hamur-app") ?? root))
