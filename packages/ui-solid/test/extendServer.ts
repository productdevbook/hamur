import { renderToString } from '@solidjs/web'
import { trackedApp } from './extendApp'

/** Loaded through Vite's SSR environment (the `node` condition): the server copy. */
export const renderTrackedPopover = () => renderToString(trackedApp() as never)
