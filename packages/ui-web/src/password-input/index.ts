import {
  keepPasswordSelection,
  passwordInputInputPrimitive,
  passwordInputInputTags,
  passwordInputPrimitive,
  passwordInputTags,
} from '@hamur/ui-dom/password-input'
import { followInstance, instanceOf, provideInstance } from '../internals/composite'
import { fieldOf } from '../internals/field'
import { FIELD, defineControl, followContext } from '../internals/form'
import { authorNamed } from '../internals/labels'
import { defineParts } from '../internals/primitive'

// The root is defined first: an Input reads its root's instance when it upgrades.
const root = defineParts(passwordInputPrimitive, passwordInputTags, {
  parts: {
    root: {
      options: (host) => ({ fieldDisabled: Boolean(fieldOf(host).disabled) }),
      bind(_, instance, { host, refresh }) {
        const stops = [provideInstance(host, instance), followContext(host, FIELD, refresh)]
        return () => {
          for (const stop of stops) stop()
        }
      },
    },
    toggle: authorNamed,
  },
})

const input = defineControl(passwordInputInputPrimitive, passwordInputInputTags, {
  parts: {
    root: {
      options: (host) => ({ root: instanceOf(host, 'password-input') }),
      bind(element, _, { host, refresh }) {
        const stopFollow = followInstance(host, 'password-input', refresh)
        const stopKeeping = keepPasswordSelection(element as HTMLInputElement)
        return () => {
          stopFollow?.()
          stopKeeping()
        }
      },
    },
  },
})

/**
 * A password field with a button that shows or hides it: `<hamur-password-input>` around
 * `<hamur-password-input-input>` (your `<input>`) and `<hamur-password-input-toggle>` (your
 * `<button>`).
 */
export const PasswordInput = {
  Root: root.Root,
  Input: input.Root,
  Toggle: root.Toggle,
  Indicator: root.Indicator,
}
