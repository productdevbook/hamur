import { useState } from 'react'
import {
  TagsInput,
  TagsInputInput,
  TagsInputList,
  TagsInputTag,
  TagsInputTagContent,
  TagsInputTagRemove,
  TagsInputTagText,
} from '@/components/ui/tags-input'

// shadcn has no Tags Input; its box is the Input's and its remove buttons are the Button's.
export default function TagsInputDemo() {
  const [topics, setTopics] = useState(['react', 'vue', 'svelte'])
  return (
    <TagsInput value={topics} onValueChange={setTopics} className="w-md max-w-full">
      <TagsInputList aria-label="Topics">
        {topics.map((topic) => (
          <TagsInputTag key={topic} value={topic}>
            <TagsInputTagContent>
              <TagsInputTagText />
              <TagsInputTagRemove />
            </TagsInputTagContent>
          </TagsInputTag>
        ))}
      </TagsInputList>
      <TagsInputInput aria-label="Add a topic" placeholder="Add a topic" />
    </TagsInput>
  )
}
