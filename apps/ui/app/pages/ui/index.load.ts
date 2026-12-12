import type { Load } from 'hamur/app'
import { uiItems, uiThemeCount, uiTools } from '../../lib/ui-data'

export const searchKeys = []

export const load = (() => ({
  origin: __UI_ORIGIN__,
  items: uiItems(),
  themes: uiThemeCount(),
  tools: uiTools(),
})) satisfies Load
