import { createHash } from 'node:crypto'
import { compileScript, parse } from 'vue/compiler-sfc'
import { transformWithOxc } from 'vite'
import type { Plugin } from 'vite'

/**
 * Compiles single-file components for the server rendering check of the showcase examples
 * (`test/server-rendering.test.ts`): the script and its template, inlined, for client rendering and
 * hydration (the server renderer renders the same render function). Styles are left out.
 */
export function vueSfc(): Plugin {
  return {
    name: 'base-ui-vue-sfc',
    enforce: 'pre',
    async transform(code, id) {
      if (!id.endsWith('.vue')) {
        return undefined
      }
      const { descriptor, errors } = parse(code, { filename: id })
      if (errors.length > 0) {
        throw errors[0]
      }
      const script = compileScript(descriptor, {
        id: createHash('sha256').update(id).digest('hex').slice(0, 8),
        inlineTemplate: true,
      })
      const result = await transformWithOxc(script.content, `${id}.ts`, { lang: 'ts' })
      return { code: result.code, map: result.map }
    },
  }
}
