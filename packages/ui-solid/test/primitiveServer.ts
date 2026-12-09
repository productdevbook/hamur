import { generateHydrationScript, renderToString } from '@solidjs/web'
import type { Primitive } from '@hamur/ui-core/primitive/index'
import type { ConformancePrimitive, TreeSpec } from '@hamur/ui-behavior-tests/primitive'
import { createParts } from '../src/internals/primitive'
import { page } from './fixtures/hydrate/primitiveApps'
import { buildTree, TAGS } from './fixtures/hydrate/primitiveTree'

/** Loaded through Vite's SSR environment (the `node` condition): the server copy. */
export function renderOnServer(primitive: ConformancePrimitive, tree: TreeSpec) {
  const Parts = createParts(primitive, TAGS) as never
  const html = renderToString(() => buildTree(Parts, tree, new Map()).element() as never)
  return { html, script: generateHydrationScript() }
}

/** Renders `page(...)` of the fixtures on the server, with the primitive built by the caller. */
export function renderPageOnServer(
  primitive: Primitive,
  tags: Record<string, string>,
  root: Record<string, unknown>,
  children: [string, Record<string, unknown>][],
) {
  const Parts = createParts(primitive, tags as never) as never
  const html = renderToString(() => page(Parts, root, children)() as never)
  return { html, script: generateHydrationScript() }
}
