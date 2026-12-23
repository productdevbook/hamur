import { Menu } from '@hamur/ui-react/menu'
import { Slider } from '@hamur/ui-react/slider'
import { Switch } from '@hamur/ui-react/switch'
import type { Copy } from './copy'

/** A switch, a slider and a menu with no style but the look's (`home-page.css`). */
export default function LookSet({ t, look }: { t: Pick<Copy, 'caps'>; look: string }) {
  return (
    <div className="hm-set">
      <label>
        <Switch.Root className="hm-switch" defaultChecked>
          <Switch.Thumb className="hm-switch-thumb" />
        </Switch.Root>
        {t.caps.email}
      </label>
      <Slider.Root className="hm-slider" defaultValue={60}>
        <Slider.Label>{t.caps.size}</Slider.Label>
        <Slider.Value />
        <Slider.Control className="hm-slider-control">
          <Slider.Track className="hm-slider-track">
            <Slider.Indicator className="hm-slider-fill" />
            <Slider.Thumb className="hm-slider-thumb" aria-label={t.caps.size} />
          </Slider.Track>
        </Slider.Control>
      </Slider.Root>
      <Menu.Root modal={false}>
        <Menu.Trigger className="hm-button">{t.caps.options}</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner className="ds-layer" sideOffset={6}>
            <Menu.Popup className="hm-menu" data-look={look}>
              {t.caps.items.map((item) => (
                <Menu.Item key={item} className="hm-menu-item">
                  {item}
                </Menu.Item>
              ))}
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    </div>
  )
}
