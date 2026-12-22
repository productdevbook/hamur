import { useEffect, useState } from 'react'
import { LoadingOverlay } from '@hamur/ui-react/loading-overlay'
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
  const [duration, setDuration] = useState(0)
  const [count, setCount] = useState(0)

  useEffect(() => {
    if (!duration) return
    const timer = setTimeout(() => {
      setDuration(0)
      setCount((value) => value + 1)
    }, duration)
    return () => clearTimeout(timer)
  }, [duration])

  return (
    <div className="loading-overlay-demo">
      <div className="loading-overlay-scroller" role="region" aria-label="Orders" tabIndex={0}>
        <LoadingOverlay.Root className="loading-overlay" loading={duration > 0} {...play('Root')}>
          <LoadingOverlay.Content className="loading-overlay-content" {...play('Content')}>
            <div className="loading-overlay-buttons">
              <button type="button" className="button" onClick={() => setDuration(100)}>
                Quick refresh
              </button>
              <button type="button" className="button" onClick={() => setDuration(2000)}>
                Slow refresh
              </button>
            </div>
            <ul className="loading-overlay-orders">
              {ORDERS.map((order) => (
                <li key={order}>{order}</li>
              ))}
            </ul>
          </LoadingOverlay.Content>
          <LoadingOverlay.Overlay className="loading-overlay-veil-tall" {...play('Overlay')}>
            <span className="loading-overlay-pinned">
              <span className="loading-overlay-spinner" aria-hidden="true" />
              Refreshing
            </span>
          </LoadingOverlay.Overlay>
        </LoadingOverlay.Root>
      </div>
      <p className="loading-overlay-note">Refreshes finished: {count}</p>
    </div>
  )
}
