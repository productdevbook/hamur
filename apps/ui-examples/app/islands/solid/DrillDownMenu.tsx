import { DrillDownMenu } from '@hamur/ui-solid/drill-down-menu'
import { play } from './_play'

export default function DrillDownMenuExample() {
  return (
    <div class="drill-down-frame">
      <DrillDownMenu.Root class="drill-down" aria-label="All departments" {...play('Root')}>
        <DrillDownMenu.Viewport class="drill-down-viewport" {...play('Viewport')}>
          <DrillDownMenu.Level class="drill-down-level" {...play('Level')}>
            <DrillDownMenu.List class="drill-down-list" {...play('List')}>
              <DrillDownMenu.Item class="drill-down-entry" {...play('Item')}>
                <DrillDownMenu.Link class="drill-down-link" href="#new" active {...play('Link')}>
                  New in
                </DrillDownMenu.Link>
              </DrillDownMenu.Item>
              <DrillDownMenu.Item class="drill-down-entry" {...play('Item')}>
                <DrillDownMenu.Trigger class="drill-down-trigger" value="men" {...play('Trigger')}>
                  Men
                </DrillDownMenu.Trigger>
              </DrillDownMenu.Item>
              <DrillDownMenu.Item class="drill-down-entry" {...play('Item')}>
                <DrillDownMenu.Trigger
                  class="drill-down-trigger"
                  value="women"
                  {...play('Trigger')}
                >
                  Women
                </DrillDownMenu.Trigger>
              </DrillDownMenu.Item>
              <DrillDownMenu.Item class="drill-down-entry" {...play('Item')}>
                <DrillDownMenu.Link class="drill-down-link" href="#sale" {...play('Link')}>
                  Sale
                </DrillDownMenu.Link>
              </DrillDownMenu.Item>
            </DrillDownMenu.List>
          </DrillDownMenu.Level>
          <DrillDownMenu.Level value="men" class="drill-down-level" {...play('Level')}>
            <DrillDownMenu.Back class="drill-down-back" {...play('Back')}>
              All departments
            </DrillDownMenu.Back>
            <DrillDownMenu.Title class="drill-down-heading" {...play('Title')}>
              Men
            </DrillDownMenu.Title>
            <DrillDownMenu.List class="drill-down-list" {...play('List')}>
              <DrillDownMenu.Item class="drill-down-entry" {...play('Item')}>
                <DrillDownMenu.Link class="drill-down-link" href="#men" {...play('Link')}>
                  All Men
                </DrillDownMenu.Link>
              </DrillDownMenu.Item>
              <DrillDownMenu.Item class="drill-down-entry" {...play('Item')}>
                <DrillDownMenu.Trigger
                  class="drill-down-trigger"
                  value="shoes"
                  {...play('Trigger')}
                >
                  Shoes
                </DrillDownMenu.Trigger>
              </DrillDownMenu.Item>
              <DrillDownMenu.Item class="drill-down-entry" {...play('Item')}>
                <DrillDownMenu.Link class="drill-down-link" href="#shirts" {...play('Link')}>
                  Shirts
                </DrillDownMenu.Link>
              </DrillDownMenu.Item>
            </DrillDownMenu.List>
          </DrillDownMenu.Level>
          <DrillDownMenu.Level value="shoes" class="drill-down-level" {...play('Level')}>
            <DrillDownMenu.Back class="drill-down-back" {...play('Back')}>
              Men
            </DrillDownMenu.Back>
            <DrillDownMenu.Title class="drill-down-heading" {...play('Title')}>
              Shoes
            </DrillDownMenu.Title>
            <DrillDownMenu.List class="drill-down-list" {...play('List')}>
              <DrillDownMenu.Item class="drill-down-entry" {...play('Item')}>
                <DrillDownMenu.Link class="drill-down-link" href="#shoes" {...play('Link')}>
                  All Shoes
                </DrillDownMenu.Link>
              </DrillDownMenu.Item>
              <DrillDownMenu.Item class="drill-down-entry" {...play('Item')}>
                <DrillDownMenu.Link class="drill-down-link" href="#boots" {...play('Link')}>
                  Boots
                </DrillDownMenu.Link>
              </DrillDownMenu.Item>
              <DrillDownMenu.Item class="drill-down-entry" {...play('Item')}>
                <DrillDownMenu.Link class="drill-down-link" href="#sneakers" {...play('Link')}>
                  Sneakers
                </DrillDownMenu.Link>
              </DrillDownMenu.Item>
            </DrillDownMenu.List>
          </DrillDownMenu.Level>
          <DrillDownMenu.Level value="women" class="drill-down-level" {...play('Level')}>
            <DrillDownMenu.Back class="drill-down-back" {...play('Back')}>
              All departments
            </DrillDownMenu.Back>
            <DrillDownMenu.Title class="drill-down-heading" {...play('Title')}>
              Women
            </DrillDownMenu.Title>
            <DrillDownMenu.List class="drill-down-list" {...play('List')}>
              <DrillDownMenu.Item class="drill-down-entry" {...play('Item')}>
                <DrillDownMenu.Link class="drill-down-link" href="#women" {...play('Link')}>
                  All Women
                </DrillDownMenu.Link>
              </DrillDownMenu.Item>
              <DrillDownMenu.Item class="drill-down-entry" {...play('Item')}>
                <DrillDownMenu.Link class="drill-down-link" href="#dresses" {...play('Link')}>
                  Dresses
                </DrillDownMenu.Link>
              </DrillDownMenu.Item>
              <DrillDownMenu.Item class="drill-down-entry" {...play('Item')}>
                <DrillDownMenu.Link class="drill-down-link" href="#bags" {...play('Link')}>
                  Bags
                </DrillDownMenu.Link>
              </DrillDownMenu.Item>
            </DrillDownMenu.List>
          </DrillDownMenu.Level>
        </DrillDownMenu.Viewport>
      </DrillDownMenu.Root>
    </div>
  )
}
