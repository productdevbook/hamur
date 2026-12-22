/** What the `/ui` pages read. */
import { notFound } from 'hamur/app'
import { defineHandler, std } from 'hamur/server'
import { pageOf } from '../app/lib/pages'
import { uiGuide, uiItemData, uiItems, uiNav, uiThemeCount, uiTools } from '../app/lib/ui-data'
import { headlessOf, POINTERS } from '../app/lib/ui-plan'

/** The sidebar's Components group. */
export const getUiNav = defineHandler({ method: 'GET', handler: () => uiNav() })

export const getUiHome = defineHandler({
  method: 'GET',
  handler: () => ({
    origin: __UI_ORIGIN__,
    items: uiItems(),
    themes: uiThemeCount(),
    tools: uiTools(),
  }),
})

export const getUiCli = defineHandler({ method: 'GET', handler: () => uiGuide('cli') })
export const getUiCreate = defineHandler({ method: 'GET', handler: () => uiGuide('create') })
export const getUiDarkMode = defineHandler({ method: 'GET', handler: () => uiGuide('dark-mode') })
export const getUiInstallation = defineHandler({ method: 'GET', handler: () => uiGuide('installation') })
export const getUiIntroduction = defineHandler({ method: 'GET', handler: () => uiGuide('introduction') })
export const getUiThemes = defineHandler({ method: 'GET', handler: () => uiGuide('themes') })
export const getUiTheming = defineHandler({ method: 'GET', handler: () => uiGuide('theming') })

export const listUiItems = defineHandler({ method: 'GET', handler: () => uiItems() })

/** Every item of the registry the site builds; Sonner and Typography are pages of their own. */
export const listUiItemParams = defineHandler({
  method: 'GET',
  handler: () => uiItems().map(({ name }) => ({ name })),
})

export const getUiItem = defineHandler({
  method: 'GET',
  input: std.object({ name: std.string() }),
  async handler({ name }) {
    const items = uiItems()
    const at = items.findIndex((item) => item.name === name)
    if (at < 0) notFound('No such component')
    const { prose, item, sources } = await uiItemData(name)
    const headless = headlessOf(name)
    return {
      ...items[at],
      prose,
      item,
      headless: pageOf(headless) ? headless : null,
      tools: uiTools(),
      sources,
      prev: items[(at - 1 + items.length) % items.length],
      next: items[(at + 1) % items.length],
    }
  },
})

export const getUiSonner = defineHandler({
  method: 'GET',
  handler: async () => ({
    item: (await uiItemData(POINTERS.sonner)).item,
    tools: uiTools(),
  }),
})
