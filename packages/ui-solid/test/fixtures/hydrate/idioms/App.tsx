import { CSPProvider } from '../../../../src/csp-provider'
import { DirectionProvider } from '../../../../src/direction-provider'
import { Probe } from './Probe'

export function App() {
  return (
    <DirectionProvider direction="rtl">
      <CSPProvider nonce="abc" disableStyleElements>
        <Probe />
      </CSPProvider>
    </DirectionProvider>
  )
}
