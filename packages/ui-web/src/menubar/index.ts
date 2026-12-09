import { menubarPrimitive, menubarTags } from '@hamur/ui-dom/menubar'
import type { MenubarApi } from '@hamur/ui-dom/menubar'
import { keyOf } from '../internals/composite'
import { isRtl } from '../internals/field'
import { defineParts } from '../internals/primitive'

/** The container for menus: `<hamur-menubar>`, around `<hamur-menu>` roots. */
export const Menubar = defineParts(menubarPrimitive, menubarTags, {
  parts: {
    root: {
      bind(_, instance, { host }) {
        const api = instance.api as unknown as MenubarApi
        api.setRtl(isRtl(host))
        api.setRootId(host.id || keyOf(host))
      },
    },
  },
}).Root
