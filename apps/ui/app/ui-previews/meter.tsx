import { Meter, MeterLabel, MeterValue } from '@hamur/ui/react/meter'

export default function MeterDemo() {
  return (
    <Meter value={24} className="w-56">
      <MeterLabel>Storage Used</MeterLabel>
      <MeterValue />
    </Meter>
  )
}
