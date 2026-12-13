import { webIsland } from '../../web-island'
import source from './SidebarPersisted.html?raw'

const PREHYDRATION = /<!-- prehydration:[\s\S]*?-->/

const markup =
  typeof document === 'undefined'
    ? source.replace(
        PREHYDRATION,
        `<script>${(await import('@hamur/ui-web/server')).getSidebarPrehydrationScript({
          storageKey: 'sidebar-persisted-example',
          storage: 'local',
        })}</script>`,
      )
    : source

export default await webIsland(markup, {
  '@hamur/ui-web/sidebar': () => import('@hamur/ui-web/sidebar'),
})
