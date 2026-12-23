import { For, createSignal, onCleanup } from 'solid-js'
import { LoadingOverlay } from '@hamur/ui-solid/loading-overlay'
import { play } from './_play'

const ORDERS = [
  'Order 1041, two loaves of rye',
  'Order 1042, a box of cinnamon buns',
  'Order 1043, one sourdough',
  'Order 1044, a birthday cake',
  'Order 1045, six croissants',
  'Order 1046, a bag of coffee',
  'Order 1047, three baguettes',
  'Order 1048, a fruit tart',
  'Order 1049, a seed loaf',
  'Order 1050, two flat breads',
]

export default function LoadingOverlayRefreshExample() {
  const [loading, setLoading] = createSignal(false)
  const [count, setCount] = createSignal(0)
  let timer: ReturnType<typeof setTimeout> | undefined
  onCleanup(() => clearTimeout(timer))

  const refresh = (duration: number) => {
    clearTimeout(timer)
    setLoading(true)
    timer = setTimeout(() => {
      setLoading(false)
      setCount((value) => value + 1)
    }, duration)
  }

  return (
    <div class="loading-overlay-demo">
      <div class="loading-overlay-scroller" role="region" aria-label="Orders" tabindex="0">
        <LoadingOverlay.Root class="loading-overlay" loading={loading()} {...play('Root')}>
          <LoadingOverlay.Content class="loading-overlay-content" {...play('Content')}>
            <div class="loading-overlay-buttons">
              <button type="button" class="button" onClick={() => refresh(100)}>
                Quick refresh
              </button>
              <button type="button" class="button" onClick={() => refresh(2000)}>
                Slow refresh
              </button>
            </div>
            <ul class="loading-overlay-orders">
              <For each={ORDERS}>{(order) => <li>{order}</li>}</For>
            </ul>
          </LoadingOverlay.Content>
          <LoadingOverlay.Overlay class="loading-overlay-veil-tall" {...play('Overlay')}>
            <span class="loading-overlay-pinned">
              <span class="loading-overlay-spinner" aria-hidden="true" />
              Refreshing
            </span>
          </LoadingOverlay.Overlay>
        </LoadingOverlay.Root>
      </div>
      <p class="loading-overlay-note">Refreshes finished: {count()}</p>
    </div>
  )
}
