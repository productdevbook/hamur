import { NO_RADIO_PARENT, radioPrimitive, radioTags } from '@hamur/ui-dom/radio'
import type { RadioApi } from '@hamur/ui-dom/radio'
import { defineControl } from '../internals/form'
import { controlRoot, fieldOf, groupOf, itemDisabledOf } from '../internals/field'
import { attributeOption } from '../internals/own-parts'

const parts = defineControl(radioPrimitive, radioTags, {
  parts: {
    root: {
      options: attributeOption('value'),
      ...controlRoot('radio-group', (instance, host) => {
        const api = instance.api as RadioApi
        api.setGroup(groupOf(host, 'radio-group'))
        api.setParent({
          ...NO_RADIO_PARENT,
          itemDisabled: itemDisabledOf(host),
          setFieldTouched: fieldOf(host).setTouched,
        })
      }),
    },
  },
})

/** A radio button: `<hamur-radio>` and its indicator, in a `<hamur-radio-group>`. */
export const Radio = { Root: parts.Root, Indicator: parts.Indicator }
