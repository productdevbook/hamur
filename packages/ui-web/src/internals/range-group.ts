import { getRangeLocale } from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { instanceOf, provideInstance } from './composite'
import type { PartHooks } from './primitive'
import { rangeRoot, rangeValue } from './range'

type Locale = { locale?: Intl.LocalesArgument | undefined }
type ItemText = (instance: AnyInstance, locale: Intl.LocalesArgument | undefined) => unknown

/** A MeterGroup's or ProgressGroup's parts: its Items read its instance; its Value shows the total. */
export const rangeGroupParts = (value: Parameters<typeof rangeValue>[0]) => ({
  root: { bind: (_, instance, { host }) => provideInstance(host, instance) } satisfies PartHooks,
  value: rangeValue(value),
})

/**
 * An Item's parts: the group's instance and the hidden `x` on its root, and its Value's text, the
 * Item's value in the group's locale (`en-US` until hydrated).
 */
export const rangeGroupItemParts = (group: string, text: ItemText) => ({
  root: {
    ...rangeRoot,
    options: (host) => ({ root: instanceOf(host, group) }),
  } satisfies PartHooks,
  value: {
    bind: (element, instance) =>
      instance.watch((tracker) => {
        const view = instance.view(tracker) as unknown as AnyInstance & {
          state: { hydrated: boolean; root?: { options: Locale } }
        }
        const locale = getRangeLocale(view.state.root?.options.locale, view.state.hydrated)
        // Read through the view, so a new group value shows.
        const next = String(text(view, locale) ?? '')
        if (element.textContent !== next) element.textContent = next
      }),
  } satisfies PartHooks,
})
