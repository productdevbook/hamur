import { menuPrimitive as menu, contextMenuPrimitive as contextMenu } from './menu-base'
import { enableDirectFiltering } from './popups/menuRuntime'

export * from './menu-base'
export const menuPrimitive = enableDirectFiltering(menu)
export const contextMenuPrimitive = enableDirectFiltering(contextMenu)
