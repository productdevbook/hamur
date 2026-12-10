import { drawerProviderPrimitive, drawerProviderTags } from '@hamur/ui-dom/drawer'
import { defineParts } from '../../internals/primitive'

/** The registry of the drawers inside it, with the indent that scales while one is open: `<hamur-drawer-provider>`. */
export const DrawerProvider = defineParts(drawerProviderPrimitive, drawerProviderTags)
