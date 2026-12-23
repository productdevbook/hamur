import { Component } from '@angular/core'
import { DrillDownMenu } from '@hamur/ui-angular/drill-down-menu'
import { play } from './_play'

@Component({
  selector: 'drill-down-menu-example',
  imports: [DrillDownMenu],
  template: `
    <div class="drill-down-frame">
      <nav
        hamurDrillDownMenuRoot
        class="drill-down"
        aria-label="All departments"
        (pathChange)="play.emit('Root', 'pathChange', $event)"
      >
        <div hamurDrillDownMenuViewport class="drill-down-viewport">
          <div hamurDrillDownMenuLevel class="drill-down-level">
            <ul hamurDrillDownMenuList class="drill-down-list">
              <li hamurDrillDownMenuItem class="drill-down-entry">
                <a hamurDrillDownMenuLink class="drill-down-link" href="#new" active>New in</a>
              </li>
              <li hamurDrillDownMenuItem class="drill-down-entry">
                <button hamurDrillDownMenuTrigger class="drill-down-trigger" value="men">
                  Men
                </button>
              </li>
              <li hamurDrillDownMenuItem class="drill-down-entry">
                <button hamurDrillDownMenuTrigger class="drill-down-trigger" value="women">
                  Women
                </button>
              </li>
              <li hamurDrillDownMenuItem class="drill-down-entry">
                <a hamurDrillDownMenuLink class="drill-down-link" href="#sale">Sale</a>
              </li>
            </ul>
          </div>
          <div hamurDrillDownMenuLevel value="men" class="drill-down-level">
            <button hamurDrillDownMenuBack class="drill-down-back">All departments</button>
            <h2 hamurDrillDownMenuTitle class="drill-down-heading">Men</h2>
            <ul hamurDrillDownMenuList class="drill-down-list">
              <li hamurDrillDownMenuItem class="drill-down-entry">
                <a hamurDrillDownMenuLink class="drill-down-link" href="#men">All Men</a>
              </li>
              <li hamurDrillDownMenuItem class="drill-down-entry">
                <button hamurDrillDownMenuTrigger class="drill-down-trigger" value="shoes">
                  Shoes
                </button>
              </li>
              <li hamurDrillDownMenuItem class="drill-down-entry">
                <a hamurDrillDownMenuLink class="drill-down-link" href="#shirts">Shirts</a>
              </li>
            </ul>
          </div>
          <div hamurDrillDownMenuLevel value="shoes" class="drill-down-level">
            <button hamurDrillDownMenuBack class="drill-down-back">Men</button>
            <h2 hamurDrillDownMenuTitle class="drill-down-heading">Shoes</h2>
            <ul hamurDrillDownMenuList class="drill-down-list">
              <li hamurDrillDownMenuItem class="drill-down-entry">
                <a hamurDrillDownMenuLink class="drill-down-link" href="#shoes">All Shoes</a>
              </li>
              <li hamurDrillDownMenuItem class="drill-down-entry">
                <a hamurDrillDownMenuLink class="drill-down-link" href="#boots">Boots</a>
              </li>
              <li hamurDrillDownMenuItem class="drill-down-entry">
                <a hamurDrillDownMenuLink class="drill-down-link" href="#sneakers">Sneakers</a>
              </li>
            </ul>
          </div>
          <div hamurDrillDownMenuLevel value="women" class="drill-down-level">
            <button hamurDrillDownMenuBack class="drill-down-back">All departments</button>
            <h2 hamurDrillDownMenuTitle class="drill-down-heading">Women</h2>
            <ul hamurDrillDownMenuList class="drill-down-list">
              <li hamurDrillDownMenuItem class="drill-down-entry">
                <a hamurDrillDownMenuLink class="drill-down-link" href="#women">All Women</a>
              </li>
              <li hamurDrillDownMenuItem class="drill-down-entry">
                <a hamurDrillDownMenuLink class="drill-down-link" href="#dresses">Dresses</a>
              </li>
              <li hamurDrillDownMenuItem class="drill-down-entry">
                <a hamurDrillDownMenuLink class="drill-down-link" href="#bags">Bags</a>
              </li>
            </ul>
          </div>
        </div>
      </nav>
    </div>
  `,
})
export default class Example {
  protected readonly play = play
}
