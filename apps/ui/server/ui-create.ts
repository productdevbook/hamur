import { createError, defineHandler } from 'hamur/server'
import { hamurApp } from '../../../packages/ui/docs/installation'
import { frameworks } from '../../../packages/ui/registry'
import { createApp, createItem, parseCode, type Part } from '../app/lib/ui-create'
import { uiGuide } from '../app/lib/ui-data'

const DIRS = ['react', 'vue', 'hamur-vue', 'shadcn-svelte', 'svelte', 'solid', 'angular']
const PARTS = ['all', 'colors', 'fonts']

const answer = (value: unknown) =>
  new Response(`${JSON.stringify(value, null, 2)}\n`, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  })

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
    return answer(createItem(config, await uiGuide('create'), dir, only as Part))
  },
})

/** The same theme as the files and packages `hamur init --theme` writes into a new app. */
export const uiCreateApp = defineHandler({
  route: '/r/:fw/app/:code.json',
  method: 'GET',
  raw: true,
  async handler({ fw, code }: { fw: string; code: string }) {
    const config = parseCode(code)
    const framework = frameworks.find((name) => name === fw)
    if (!config || !framework) throw createError({ status: 404, message: 'No such theme' })
    return answer(createApp(config, await uiGuide('create'), hamurApp(framework)))
  },
})
