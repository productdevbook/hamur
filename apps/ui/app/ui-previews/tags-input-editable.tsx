import { useState } from 'react'
import {
  TagsInput,
  TagsInputClear,
  TagsInputInput,
  TagsInputList,
  TagsInputTag,
  TagsInputTagContent,
  TagsInputTagEditInput,
  TagsInputTagRemove,
  TagsInputTagText,
} from '@hamur/ui/react/tags-input'

// Enter or a double-click on a tag edits it; typing a topic already there is refused.
export default function TagsInputEditableDemo() {
  const [topics, setTopics] = useState(['react', 'vue'])
  return (
    <TagsInput value={topics} onValueChange={setTopics} editable className="w-md max-w-full">
      <TagsInputList aria-label="Topics">
        {topics.map((topic) => (
          <TagsInputTag key={topic} value={topic}>
            <TagsInputTagContent>
              <TagsInputTagText />
              <TagsInputTagEditInput />
              <TagsInputTagRemove />
            </TagsInputTagContent>
          </TagsInputTag>
        ))}
      </TagsInputList>
      <TagsInputInput aria-label="Add a topic" placeholder="Add a topic" />
      <TagsInputClear aria-label="Remove all topics" />
    </TagsInput>
  )
}
