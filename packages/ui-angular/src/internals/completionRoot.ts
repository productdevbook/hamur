import { InjectionToken } from '@angular/core'
import type { Root } from './primitive'

export const COMPLETION_ROOT = new InjectionToken<Root>('BaseUiInlineCompletionRoot')
