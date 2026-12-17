import { createError, defineHandler } from 'hamur/server'
import { createItem, parseCode, type Part } from '../app/lib/ui-create'
import { uiGuide } from '../app/lib/ui-data'

const DIRS = ['react', 'vue', 'shadcn-svelte', 'svelte', 'solid', 'angular']
const PARTS = ['all', 'colors', 'fonts']

/** The theme `/ui/create` built, as the item the CLI installs: the code in the address is all of it. */
export const uiCreateItem = defineHandler({
  route: '/r/:dir/create/:code.json',
  method: 'GET',
  raw: true,
  async handler({ dir, code, only = 'all' }: { dir: string; code: string; only?: string }) {
    const config = parseCode(code)
    if (!config || !DIRS.includes(dir)) throw createError({ status: 404, message: 'No such theme' })
    if (!PARTS.includes(only)) {
      throw createError({ status: 400, message: 'only is "colors" or "fonts"' })
    }
    const item = createItem(config, await uiGuide('create'), dir, only as Part)
    return new Response(`${JSON.stringify(item, null, 2)}\n`, {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=3600',
      },
    })
  },
})
