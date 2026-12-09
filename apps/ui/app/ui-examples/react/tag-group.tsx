import { useState } from 'react'
import {
  TagGroup,
  TagGroupEmpty,
  TagGroupTag,
  TagGroupTagContent,
  TagGroupTagRemove,
  TagGroupTagText,
} from '@/components/ui/tag-group'

// shadcn has no Tag Group; its chips are the Tags Input's and its remove buttons the Button's.
export default function TagGroupDemo() {
  const [labels, setLabels] = useState(['bug', 'docs', 'performance'])
  return (
    <TagGroup
      aria-label="Labels"
      onRemove={(values) => setLabels((current) => current.filter((l) => !values.includes(l)))}
      className="w-md max-w-full"
    >
      {labels.map((label) => (
        <TagGroupTag key={label} value={label}>
          <TagGroupTagContent>
            <TagGroupTagText />
            <TagGroupTagRemove />
          </TagGroupTagContent>
        </TagGroupTag>
      ))}
      <TagGroupEmpty>No labels.</TagGroupEmpty>
    </TagGroup>
  )
}
