import {
  ProgressGroup,
  ProgressGroupIndicator,
  ProgressGroupItem,
  ProgressGroupItemLabel,
  ProgressGroupItemValue,
  ProgressGroupLabel,
  ProgressGroupTrack,
  ProgressGroupValue,
} from '@hamur/ui/react/progress-group'

const stages = ['Upload', 'Process', 'Publish']

export default function ProgressGroupDemo() {
  return (
    <ProgressGroup value={[40, 20, 0]} className="w-72">
      <ProgressGroupLabel>Uploading</ProgressGroupLabel>
      <ProgressGroupValue />
      <ProgressGroupTrack>
        {stages.map((name, index) => (
          <ProgressGroupIndicator key={name} index={index} />
        ))}
      </ProgressGroupTrack>
      {stages.map((name, index) => (
        <ProgressGroupItem key={name} index={index}>
          <ProgressGroupItemLabel>{name}</ProgressGroupItemLabel>
          <ProgressGroupItemValue />
        </ProgressGroupItem>
      ))}
    </ProgressGroup>
  )
}
