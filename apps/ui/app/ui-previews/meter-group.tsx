import {
  MeterGroup,
  MeterGroupIndicator,
  MeterGroupItem,
  MeterGroupItemLabel,
  MeterGroupItemValue,
  MeterGroupLabel,
  MeterGroupTrack,
  MeterGroupValue,
} from '@hamur/ui/react/meter-group'

const kinds = ['Apps', 'Photos', 'System']

export default function MeterGroupDemo() {
  return (
    <MeterGroup value={[20, 35, 12]} className="w-72">
      <MeterGroupLabel>Storage Used</MeterGroupLabel>
      <MeterGroupValue />
      <MeterGroupTrack>
        {kinds.map((name, index) => (
          <MeterGroupIndicator key={name} index={index} />
        ))}
      </MeterGroupTrack>
      {kinds.map((name, index) => (
        <MeterGroupItem key={name} index={index}>
          <MeterGroupItemLabel>{name}</MeterGroupItemLabel>
          <MeterGroupItemValue />
        </MeterGroupItem>
      ))}
    </MeterGroup>
  )
}
