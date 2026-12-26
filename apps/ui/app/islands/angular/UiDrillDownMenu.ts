import { Component } from '@angular/core'
import {
  DrillDownMenu,
  DrillDownMenuViewport,
  DrillDownMenuLevel,
  DrillDownMenuBack,
  DrillDownMenuTitle,
  DrillDownMenuList,
  DrillDownMenuItem,
  DrillDownMenuLink,
  DrillDownMenuTrigger,
} from '@hamur/ui/angular/drill-down-menu/drill-down-menu'

@Component({
  selector: 'ui-drill-down-menu-demo',
  imports: [
    DrillDownMenu,
    DrillDownMenuViewport,
    DrillDownMenuLevel,
    DrillDownMenuBack,
    DrillDownMenuTitle,
    DrillDownMenuList,
    DrillDownMenuItem,
    DrillDownMenuLink,
    DrillDownMenuTrigger,
  ],
  template: `
    <nav uiDrillDownMenu class="w-xs max-w-full" aria-label="Browse">
      <div uiDrillDownMenuViewport>
        <div uiDrillDownMenuLevel>
          <h2 uiDrillDownMenuTitle>Library</h2>
          <ul uiDrillDownMenuList>
            <li uiDrillDownMenuItem>
              <button uiDrillDownMenuTrigger value="components">Components</button>
            </li>
            <li uiDrillDownMenuItem>
              <a uiDrillDownMenuLink href="/ui/themes">Themes</a>
            </li>
          </ul>
        </div>
        <div uiDrillDownMenuLevel value="components">
          <button uiDrillDownMenuBack>Back</button>
          <h2 uiDrillDownMenuTitle>Components</h2>
          <ul uiDrillDownMenuList>
            <li uiDrillDownMenuItem>
              <a uiDrillDownMenuLink href="/components">Headless</a>
            </li>
            <li uiDrillDownMenuItem>
              <a uiDrillDownMenuLink href="/ui/components">Styled</a>
            </li>
          </ul>
        </div>
      </div>
    </nav>
  `,
})
export default class Example {}
