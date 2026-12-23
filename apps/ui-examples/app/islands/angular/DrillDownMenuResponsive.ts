import { Component, signal } from '@angular/core'
import { Drawer } from '@hamur/ui-angular/drawer'
import { DrillDownMenu } from '@hamur/ui-angular/drill-down-menu'
import { NavigationMenu } from '@hamur/ui-angular/navigation-menu'
import { play } from './_play'

interface Level {
  value?: string
  title?: string
  back?: string
  links: [string, string][]
  opens: [string, string][]
}

const LEVELS: Level[] = [
  {
    links: [
      ['#new', 'New in'],
      ['#sale', 'Sale'],
    ],
    opens: [
      ['men', 'Men'],
      ['women', 'Women'],
    ],
  },
  {
    value: 'men',
    title: 'Men',
    back: 'All departments',
    links: [
      ['#men', 'All Men'],
      ['#shirts', 'Shirts'],
    ],
    opens: [['shoes', 'Shoes']],
  },
  {
    value: 'shoes',
    title: 'Shoes',
    back: 'Men',
    links: [
      ['#shoes', 'All Shoes'],
      ['#boots', 'Boots'],
      ['#sneakers', 'Sneakers'],
    ],
    opens: [],
  },
  {
    value: 'women',
    title: 'Women',
    back: 'All departments',
    links: [
      ['#women', 'All Women'],
      ['#dresses', 'Dresses'],
      ['#bags', 'Bags'],
    ],
    opens: [],
  },
]

// The app knows where each page sits: the menu opens there.
const PATHS: Record<string, string[]> = {
  '#men': ['men'],
  '#shirts': ['men'],
  '#shoes': ['men', 'shoes'],
  '#boots': ['men', 'shoes'],
  '#sneakers': ['men', 'shoes'],
  '#women': ['women'],
  '#dresses': ['women'],
  '#bags': ['women'],
}

const LABELS = Object.fromEntries(LEVELS.flatMap((level) => level.links))
const SECTIONS = LEVELS.filter((level) => level.value === 'men' || level.value === 'women')

@Component({
  selector: 'drill-down-menu-responsive-example',
  imports: [Drawer, DrillDownMenu, NavigationMenu],
  template: `
    <div class="drill-down-page drill-down-page-resize">
      <div class="drill-down-bar">
        <ng-container
          hamurDrawerRoot
          swipeDirection="left"
          [open]="open()"
          (openChange)="open.set($event.open)"
        >
          <button hamurDrawerTrigger class="drill-down-bar-button drill-down-narrow">Menu</button>
          <ng-template hamurDrawerPortal>
            <div hamurDrawerBackdrop class="drill-down-backdrop"></div>
            <div hamurDrawerViewport class="drill-down-drawer-viewport">
              <div hamurDrawerPopup class="drill-down-drawer">
                <div hamurDrawerContent>
                  <div class="drill-down-drawer-head">
                    <h2 hamurDrawerTitle class="drill-down-drawer-title">Shop</h2>
                    <button hamurDrawerClose class="drill-down-bar-button">Close</button>
                  </div>
                  <nav
                    hamurDrillDownMenuRoot
                    class="drill-down"
                    aria-label="Departments"
                    [defaultPath]="paths[route()]"
                    (pathChange)="play.emit('Root', 'pathChange', $event)"
                  >
                    <div hamurDrillDownMenuViewport class="drill-down-viewport">
                      @for (level of levels; track level.value) {
                        <div hamurDrillDownMenuLevel class="drill-down-level" [value]="level.value">
                          @if (level.back) {
                            <button hamurDrillDownMenuBack class="drill-down-back">
                              {{ level.back }}
                            </button>
                            <h2 hamurDrillDownMenuTitle class="drill-down-heading">
                              {{ level.title }}
                            </h2>
                          }
                          <ul hamurDrillDownMenuList class="drill-down-list">
                            @for (link of level.links; track link[0]) {
                              <li hamurDrillDownMenuItem class="drill-down-entry">
                                <a
                                  hamurDrillDownMenuLink
                                  class="drill-down-link"
                                  [href]="link[0]"
                                  [active]="route() === link[0]"
                                  (click)="go($event, link[0])"
                                >
                                  {{ link[1] }}
                                </a>
                              </li>
                            }
                            @for (branch of level.opens; track branch[0]) {
                              <li hamurDrillDownMenuItem class="drill-down-entry">
                                <button
                                  hamurDrillDownMenuTrigger
                                  class="drill-down-trigger"
                                  [value]="branch[0]"
                                >
                                  {{ branch[1] }}
                                </button>
                              </li>
                            }
                          </ul>
                        </div>
                      }
                    </div>
                  </nav>
                </div>
              </div>
            </div>
          </ng-template>
        </ng-container>
        <strong>Outfitters</strong>
        <nav hamurNavigationMenuRoot class="drill-down-wide" aria-label="Departments">
          <ul hamurNavigationMenuList class="drill-down-sections">
            @for (section of sections; track section.value) {
              <li hamurNavigationMenuItem [value]="section.value">
                <button hamurNavigationMenuTrigger class="drill-down-section">
                  {{ section.title }}
                </button>
                <div hamurNavigationMenuContent class="drill-down-pane">
                  @for (link of section.links; track link[0]) {
                    <a
                      hamurNavigationMenuLink
                      class="drill-down-link"
                      [href]="link[0]"
                      [active]="route() === link[0]"
                      closeOnClick
                      (click)="go($event, link[0])"
                    >
                      {{ link[1] }}
                    </a>
                  }
                </div>
              </li>
            }
          </ul>
          <ng-template hamurNavigationMenuPortal>
            <div hamurNavigationMenuPositioner class="drill-down-positioner" [sideOffset]="8">
              <nav hamurNavigationMenuPopup class="drill-down-popup">
                <div hamurNavigationMenuViewport class="drill-down-panes"></div>
              </nav>
            </div>
          </ng-template>
        </nav>
      </div>
      <p class="drill-down-current">Current page: {{ labels[route()] }}</p>
    </div>
  `,
})
export default class Example {
  protected readonly play = play
  protected readonly levels = LEVELS
  protected readonly paths = PATHS
  protected readonly labels = LABELS
  protected readonly sections = SECTIONS
  protected readonly route = signal('#boots')
  protected readonly open = signal(false)

  protected go(event: Event, href: string) {
    event.preventDefault()
    this.route.set(href)
    this.open.set(false)
  }
}
