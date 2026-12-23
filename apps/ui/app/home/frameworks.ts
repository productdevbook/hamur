import { webFramework } from '../lib/web-info'
import { METRIC_FWS } from '../lib/data'

/** The five frameworks and the Web, in the order the page shows them. */
export const FRAMEWORKS: { id: string; label: string }[] = [
  ...METRIC_FWS,
  { id: webFramework.id, label: 'Web Components' },
]
