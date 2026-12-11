import {
  Cascader,
  CascaderClear,
  CascaderColumn,
  CascaderColumns,
  CascaderItem,
  CascaderItemIcon,
  CascaderItemIndicator,
  CascaderItemText,
  CascaderLabel,
  CascaderPopup,
  CascaderPortal,
  CascaderPositioner,
  CascaderTrigger,
  CascaderValue,
} from '@hamur/ui/react/cascader'

const labels: Record<string, string> = {
  asia: 'Asia',
  japan: 'Japan',
  tokyo: 'Tokyo',
  osaka: 'Osaka',
  korea: 'Korea',
  seoul: 'Seoul',
  busan: 'Busan',
  europe: 'Europe',
  france: 'France',
  paris: 'Paris',
  lyon: 'Lyon',
  germany: 'Germany',
  berlin: 'Berlin',
  munich: 'Munich',
}
const children: Record<string, string[]> = {
  asia: ['japan', 'korea'],
  japan: ['tokyo', 'osaka'],
  korea: ['seoul', 'busan'],
  europe: ['france', 'germany'],
  france: ['paris', 'lyon'],
  germany: ['berlin', 'munich'],
}
const roots = ['asia', 'europe']

// shadcn has no Cascader; the content follows the headless Cascader's demo.
export default function CascaderDemo() {
  return (
    <Cascader
      items={roots}
      getItemChildren={(value: string) => children[value]}
      itemToStringLabel={(value: string) => labels[value]}
      defaultValue="tokyo"
    >
      <div className="grid gap-2">
        <CascaderLabel>Location</CascaderLabel>
        <div className="flex items-center gap-1">
          <CascaderTrigger className="w-64">
            <CascaderValue placeholder="Choose a city" />
          </CascaderTrigger>
          <CascaderClear />
        </div>
      </div>
      <CascaderPortal>
        <CascaderPositioner>
          <CascaderPopup>
            <CascaderColumns aria-label="Places">
              {(column) => (
                <CascaderColumn key={column.level} column={column}>
                  {(item: string) => (
                    <CascaderItem key={item} value={item}>
                      <CascaderItemText />
                      <CascaderItemIndicator />
                      <CascaderItemIcon />
                    </CascaderItem>
                  )}
                </CascaderColumn>
              )}
            </CascaderColumns>
          </CascaderPopup>
        </CascaderPositioner>
      </CascaderPortal>
    </Cascader>
  )
}
