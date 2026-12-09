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
} from '@/components/ui/cascader'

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
      <div class="grid gap-2">
        <CascaderLabel>Location</CascaderLabel>
        <div class="flex items-center gap-1">
          <CascaderTrigger class="w-64">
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
                <CascaderColumn column={column}>
                  {(item: string) => (
                    <CascaderItem value={item}>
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
