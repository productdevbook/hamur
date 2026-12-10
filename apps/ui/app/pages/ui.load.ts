import type { Load } from 'hamur/app'
import { uiNav } from '../lib/ui-data'

export const load = (() => ({ nav: uiNav() })) satisfies Load
