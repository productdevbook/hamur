import { For } from 'solid-js'
import {
  ProgressGroup,
  ProgressGroupIndicator,
  ProgressGroupItem,
  ProgressGroupItemLabel,
  ProgressGroupItemValue,
  ProgressGroupLabel,
  ProgressGroupTrack,
  ProgressGroupValue,
} from '@/components/ui/progress-group'

const stages = ['Upload', 'Process', 'Publish']

export default function ProgressGroupDemo() {
  return (
    <ProgressGroup value={[40, 20, 0]} class="w-72">
      <ProgressGroupLabel>Uploading</ProgressGroupLabel>
      <ProgressGroupValue />
      <ProgressGroupTrack>
        <For each={stages}>{(_, index) => <ProgressGroupIndicator index={index()} />}</For>
      </ProgressGroupTrack>
      <For each={stages}>
        {(name, index) => (
          <ProgressGroupItem index={index()}>
            <ProgressGroupItemLabel>{name}</ProgressGroupItemLabel>
            <ProgressGroupItemValue />
          </ProgressGroupItem>
        )}
      </For>
    </ProgressGroup>
  )
}
