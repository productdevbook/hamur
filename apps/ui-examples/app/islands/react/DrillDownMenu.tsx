import { DrillDownMenu } from '@hamur/ui-react/drill-down-menu'
import { play } from './_play'

export default function DrillDownMenuExample() {
  return (
    <div className="drill-down-frame">
      <DrillDownMenu.Root className="drill-down" aria-label="All departments" {...play('Root')}>
        <DrillDownMenu.Viewport className="drill-down-viewport" {...play('Viewport')}>
          <DrillDownMenu.Level className="drill-down-level" {...play('Level')}>
            <DrillDownMenu.List className="drill-down-list" {...play('List')}>
              <DrillDownMenu.Item className="drill-down-entry" {...play('Item')}>
                <DrillDownMenu.Link
                  className="drill-down-link"
                  href="#new"
                  active
                  {...play('Link')}
                >
                  New in
                </DrillDownMenu.Link>
              </DrillDownMenu.Item>
              <DrillDownMenu.Item className="drill-down-entry" {...play('Item')}>
                <DrillDownMenu.Trigger
                  className="drill-down-trigger"
                  value="men"
                  {...play('Trigger')}
                >
                  Men
                </DrillDownMenu.Trigger>
              </DrillDownMenu.Item>
              <DrillDownMenu.Item className="drill-down-entry" {...play('Item')}>
                <DrillDownMenu.Trigger
                  className="drill-down-trigger"
                  value="women"
                  {...play('Trigger')}
                >
                  Women
                </DrillDownMenu.Trigger>
              </DrillDownMenu.Item>
              <DrillDownMenu.Item className="drill-down-entry" {...play('Item')}>
                <DrillDownMenu.Link className="drill-down-link" href="#sale" {...play('Link')}>
                  Sale
                </DrillDownMenu.Link>
              </DrillDownMenu.Item>
            </DrillDownMenu.List>
          </DrillDownMenu.Level>
          <DrillDownMenu.Level value="men" className="drill-down-level" {...play('Level')}>
            <DrillDownMenu.Back className="drill-down-back" {...play('Back')}>
              All departments
            </DrillDownMenu.Back>
            <DrillDownMenu.Title className="drill-down-heading" {...play('Title')}>
              Men
            </DrillDownMenu.Title>
            <DrillDownMenu.List className="drill-down-list" {...play('List')}>
              <DrillDownMenu.Item className="drill-down-entry" {...play('Item')}>
                <DrillDownMenu.Link className="drill-down-link" href="#men" {...play('Link')}>
                  All Men
                </DrillDownMenu.Link>
              </DrillDownMenu.Item>
              <DrillDownMenu.Item className="drill-down-entry" {...play('Item')}>
                <DrillDownMenu.Trigger
                  className="drill-down-trigger"
                  value="shoes"
                  {...play('Trigger')}
                >
                  Shoes
                </DrillDownMenu.Trigger>
              </DrillDownMenu.Item>
              <DrillDownMenu.Item className="drill-down-entry" {...play('Item')}>
                <DrillDownMenu.Link className="drill-down-link" href="#shirts" {...play('Link')}>
                  Shirts
                </DrillDownMenu.Link>
              </DrillDownMenu.Item>
            </DrillDownMenu.List>
          </DrillDownMenu.Level>
          <DrillDownMenu.Level value="shoes" className="drill-down-level" {...play('Level')}>
            <DrillDownMenu.Back className="drill-down-back" {...play('Back')}>
              Men
            </DrillDownMenu.Back>
            <DrillDownMenu.Title className="drill-down-heading" {...play('Title')}>
              Shoes
            </DrillDownMenu.Title>
            <DrillDownMenu.List className="drill-down-list" {...play('List')}>
              <DrillDownMenu.Item className="drill-down-entry" {...play('Item')}>
                <DrillDownMenu.Link className="drill-down-link" href="#shoes" {...play('Link')}>
                  All Shoes
                </DrillDownMenu.Link>
              </DrillDownMenu.Item>
              <DrillDownMenu.Item className="drill-down-entry" {...play('Item')}>
                <DrillDownMenu.Link className="drill-down-link" href="#boots" {...play('Link')}>
                  Boots
                </DrillDownMenu.Link>
              </DrillDownMenu.Item>
              <DrillDownMenu.Item className="drill-down-entry" {...play('Item')}>
                <DrillDownMenu.Link className="drill-down-link" href="#sneakers" {...play('Link')}>
                  Sneakers
                </DrillDownMenu.Link>
              </DrillDownMenu.Item>
            </DrillDownMenu.List>
          </DrillDownMenu.Level>
          <DrillDownMenu.Level value="women" className="drill-down-level" {...play('Level')}>
            <DrillDownMenu.Back className="drill-down-back" {...play('Back')}>
              All departments
            </DrillDownMenu.Back>
            <DrillDownMenu.Title className="drill-down-heading" {...play('Title')}>
              Women
            </DrillDownMenu.Title>
            <DrillDownMenu.List className="drill-down-list" {...play('List')}>
              <DrillDownMenu.Item className="drill-down-entry" {...play('Item')}>
                <DrillDownMenu.Link className="drill-down-link" href="#women" {...play('Link')}>
                  All Women
                </DrillDownMenu.Link>
              </DrillDownMenu.Item>
              <DrillDownMenu.Item className="drill-down-entry" {...play('Item')}>
                <DrillDownMenu.Link className="drill-down-link" href="#dresses" {...play('Link')}>
                  Dresses
                </DrillDownMenu.Link>
              </DrillDownMenu.Item>
              <DrillDownMenu.Item className="drill-down-entry" {...play('Item')}>
                <DrillDownMenu.Link className="drill-down-link" href="#bags" {...play('Link')}>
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
