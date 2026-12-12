import type { Load } from 'hamur/app'
import { uiItemData, uiTools } from '../../../lib/ui-data'
import { POINTERS } from '../../../lib/ui-plan'

export const searchKeys = []

export const load = (async () => ({
  item: (await uiItemData(POINTERS.sonner)).item,
  tools: uiTools(),
})) satisfies Load
