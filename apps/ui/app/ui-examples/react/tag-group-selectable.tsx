import {
  TagGroup,
  TagGroupTag,
  TagGroupTagContent,
  TagGroupTagText,
} from '@/components/ui/tag-group'

const statuses = [
  { value: 'open', label: 'Open' },
  { value: 'in-review', label: 'In review' },
  { value: 'merged', label: 'Merged' },
  { value: 'archived', label: 'Archived', disabled: true },
]

export default function TagGroupSelectableDemo() {
  return (
    <TagGroup
      aria-label="Status"
      selectable
      multiple
      defaultValue={['open']}
      className="w-md max-w-full"
    >
      {statuses.map((status) => (
        <TagGroupTag key={status.value} value={status.value} disabled={status.disabled}>
          <TagGroupTagContent>
            <TagGroupTagText>{status.label}</TagGroupTagText>
          </TagGroupTagContent>
        </TagGroupTag>
      ))}
    </TagGroup>
  )
}
