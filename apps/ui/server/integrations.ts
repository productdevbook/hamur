/** What the docs start and the integration pages read. */
import { defineHandler } from 'hamur/server'
import { addCommand, apps, shown, type ProvenApp } from '../../../packages/ui/docs/installation'
import angular from '../../../packages/ui-angular/package.json' with { type: 'json' }
import nuxt from '../../../packages/ui-nuxt/package.json' with { type: 'json' }
import react from '../../../packages/ui-react/package.json' with { type: 'json' }
import solid from '../../../packages/ui-solid/package.json' with { type: 'json' }
import svelte from '../../../packages/ui-svelte/package.json' with { type: 'json' }
import vue from '../../../packages/ui-vue/package.json' with { type: 'json' }
import { frameworks } from '../../ui-showcase/src/shared'
import type { CodeBlock } from '../app/lib/code-blocks'
import { readExample } from '../app/lib/examples'
import { highlightBlocks } from '../app/lib/highlight.server'
import { NUXT_CONFIG, NUXT_PREFIX, NUXT_USE } from '../app/lib/integrations'
import { named } from '../app/lib/live'
import { shownSource } from '../app/lib/source'
import { hamurCommand, MANAGERS, START } from '../app/lib/ui-create'

const BUN = MANAGERS.findIndex(([name]) => name === 'bun')

/** The Switch's example in every framework, as its page shows it. */
async function switches(): Promise<Record<string, CodeBlock>> {
  return Object.fromEntries(
    await Promise.all(
      frameworks.map(async ({ id, lang }) => {
        const raw = await readExample('switch', id, 'Switch')
        return [id, { code: named(shownSource(raw, id, 'Switch', {}).code).trim(), lang }]
      }),
    ),
  )
}

const nuxtBlocks: CodeBlock[] = [
  { code: NUXT_CONFIG, lang: 'typescript' },
  { code: NUXT_USE, lang: 'vue' },
]

/** `^22.2.0` as a reader writes it: 22.2. */
const least = (range: string) => range.replace(/^\D+/, '').replace(/(\.0)+$/, '')

export const getDocsStart = defineHandler({
  method: 'GET',
  handler: () => ({
    packages: [
      { name: react.name, needs: `React ${least(react.peerDependencies.react)}` },
      {
        name: vue.name,
        needs: `Vue ${least(vue.peerDependencies.vue)}, or Nuxt with ${nuxt.name}`,
      },
      { name: svelte.name, needs: `Svelte ${least(svelte.peerDependencies.svelte)}` },
      { name: angular.name, needs: `Angular ${least(angular.peerDependencies['@angular/core'])}` },
      { name: solid.name, needs: `Solid ${least(solid.peerDependencies['solid-js'])}` },
      { name: '@hamur/ui-web', needs: 'Any HTML page' },
    ],
  }),
})

/** The name of an app without its framework: `Vite (React)` is Vite. */
const appName = (label: string) => label.replace(/ \(.*/, '')

export const getIntegrations = defineHandler({
  method: 'GET',
  async handler() {
    const list = apps()
    const code = await switches()
    return {
      code,
      highlighted: await highlightBlocks([...Object.values(code), ...nuxtBlocks]),
      reasons: Object.fromEntries(
        list.flatMap((app) => (app.proven ? [] : [[app.id, app.reason]])),
      ),
      /** Every app of the styled layer's list, with the one a script builds in each framework. */
      proof: [...new Set(list.map((app) => appName(app.label)))].map((name) => ({
        name: name === 'Hamur' ? 'Hamur Server' : name,
        cells: frameworks.map(({ id }) => {
          const app = list.find((one) => one.framework === id && appName(one.label) === name)
          return { framework: id, app: app?.id ?? null, proven: app?.proven ?? false }
        }),
      })),
    }
  },
})

export const getHamurServer = defineHandler({
  method: 'GET',
  async handler() {
    const code = await switches()
    const list = apps()
    return {
      code,
      highlighted: await highlightBlocks(Object.values(code)),
      commands: Object.fromEntries(
        frameworks.map(({ id }) => {
          const app = list.find((one): one is ProvenApp => one.proven && one.id === `hamur-${id}`)!
          return [
            id,
            {
              create: hamurCommand(START, id, 'my-app', [], BUN),
              add: shown(addCommand(app.cli, `${__UI_ORIGIN__}/r/${app.items}/dialog.json`)),
            },
          ]
        }),
      ),
    }
  },
})

export const getNuxt = defineHandler({
  method: 'GET',
  handler: async () => ({
    kit: nuxt.peerDependencies['@nuxt/kit'],
    highlighted: await highlightBlocks([...nuxtBlocks, { code: NUXT_PREFIX, lang: 'typescript' }]),
  }),
})
