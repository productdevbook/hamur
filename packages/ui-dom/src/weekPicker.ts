import { WEEK_PICKER_INITIAL_FOCUS_SELECTOR, WEEK_PICKER_WARNINGS } from '@hamur/ui-core'
import type { Props } from '@hamur/ui-core'
import { warn } from '@hamur/ui-utils/warn'
import { Timeout } from './popups/timeout'

export function getWeekPickerInitialFocus(popup: Element | null): HTMLElement | null {
  return popup?.querySelector<HTMLElement>(WEEK_PICKER_INITIAL_FOCUS_SELECTOR) ?? null
}

export function getWeekPickerTriggerProps(options: {
  id: string | undefined
  fieldLabelId: string | undefined
  ariaLabel: string | undefined
  ariaLabelledBy: string | undefined
}): Props {
  if (options.ariaLabel != null || options.ariaLabelledBy != null) {
    return { id: options.id }
  }
  return {
    id: options.id,
    'aria-labelledby':
      options.fieldLabelId && options.id ? `${options.fieldLabelId} ${options.id}` : undefined,
  }
}

export function getWeekPickerPopupProps(options: {
  label: string
  ariaLabel: string | undefined
  ariaLabelledBy: string | undefined
}): Props {
  return {
    'aria-label': options.ariaLabelledBy || options.ariaLabel ? options.ariaLabel : options.label,
  }
}

export class WeekPickerTriggerNameCheck {
  private timeout = new Timeout()

  check(element: Element | null) {
    if (process.env.NODE_ENV === 'production' || !element) {
      return
    }
    this.timeout.start(0, () => {
      const named =
        (element.textContent ?? '').trim() !== '' ||
        element.hasAttribute('aria-label') ||
        element.hasAttribute('aria-labelledby')
      if (!named) {
        warn(WEEK_PICKER_WARNINGS.triggerName)
      }
    })
  }

  dispose() {
    this.timeout.clear()
  }
}
