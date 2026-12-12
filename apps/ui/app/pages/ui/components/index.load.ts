import type { Load } from 'hamur/app'
import { uiItems } from '../../../lib/ui-data'

export const searchKeys = []

export const load = (() => ({ items: uiItems() })) satisfies Load
