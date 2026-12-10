import { generateId } from '@hamur/ui-utils/generateId'
import { createToastManagerCore } from '@hamur/ui-core'
import type { ToastManager } from './types'

export { injectToastManager } from './toastParts'

export function createToastManager<Data extends object = any>(): ToastManager<Data> {
  return createToastManagerCore(() => generateId('toast')) as ToastManager<Data>
}
