import { defineHandler } from 'hamur/server'
import { codeKey, docsCode, frameworkOf } from '../app/lib/code-blocks'
import { highlightOnServer } from '../app/lib/highlight.server'
import { loadPage } from '../app/lib/model'
import { pageOf } from '../app/lib/pages'

/**
 * The code of a component's page in one framework as highlighted HTML, by `codeKey` (the docs page's
 * `Code` reads it), at `codeURL`. The build writes every page's answer as a file.
 */
export const highlightPage = defineHandler({
  route: '/docs-code/:id/:framework.json',
  method: 'GET',
  async handler({ id, framework }: { id: string; framework: string }): Promise<Record<string, string>> {
    const comp = pageOf(id)
    const page = comp && (await loadPage(id))
    if (!comp || !page) return {}
    const blocks = docsCode(page, comp, frameworkOf(framework, comp.file))
    const html = await Promise.all(blocks.map((b) => highlightOnServer(b.code, b.lang)))
    return Object.fromEntries(blocks.map((b, i) => [codeKey(b.code, b.lang), html[i]]))
  },
})
