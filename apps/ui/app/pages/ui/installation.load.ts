import type { Load } from 'hamur/app'
import { uiGuide } from '../../lib/ui-data'

export const load = (() => uiGuide('installation')) satisfies Load
