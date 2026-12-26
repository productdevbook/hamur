import {
  AlphabetIndex,
  AlphabetIndexSection,
  AlphabetIndexList,
  AlphabetIndexItem,
  AlphabetIndexBubble,
} from '@hamur/ui/solid/alphabet-index'

export default function AlphabetIndexDemo() {
  return (
    <AlphabetIndex class="max-w-sm">
      <div class="h-52 min-w-0 flex-1 overflow-y-auto pb-36">
        <AlphabetIndexSection value="A">
          <strong class="me-4">A</strong>Ada Bell
        </AlphabetIndexSection>
        <AlphabetIndexSection value="B">
          <strong class="me-4">B</strong>Ben Ortiz
        </AlphabetIndexSection>
        <AlphabetIndexSection value="C">
          <strong class="me-4">C</strong>Cora Lee
        </AlphabetIndexSection>
        <AlphabetIndexSection value="D">
          <strong class="me-4">D</strong>Dara West
        </AlphabetIndexSection>
        <AlphabetIndexSection value="E">
          <strong class="me-4">E</strong>Eli Shaw
        </AlphabetIndexSection>
        <AlphabetIndexSection value="F">
          <strong class="me-4">F</strong>Fern Hall
        </AlphabetIndexSection>
      </div>
      <AlphabetIndexList>
        <AlphabetIndexItem value="A">A</AlphabetIndexItem>
        <AlphabetIndexItem value="B">B</AlphabetIndexItem>
        <AlphabetIndexItem value="C">C</AlphabetIndexItem>
        <AlphabetIndexItem value="D">D</AlphabetIndexItem>
        <AlphabetIndexItem value="E">E</AlphabetIndexItem>
        <AlphabetIndexItem value="F">F</AlphabetIndexItem>
        <AlphabetIndexBubble></AlphabetIndexBubble>
      </AlphabetIndexList>
    </AlphabetIndex>
  )
}
