import {
  AlphabetIndex,
  AlphabetIndexSection,
  AlphabetIndexList,
  AlphabetIndexItem,
  AlphabetIndexBubble,
} from '@hamur/ui/react/alphabet-index'

export default function AlphabetIndexDemo() {
  return (
    <AlphabetIndex className="w-sm max-w-full">
      <div className="h-52 min-w-0 flex-1 overflow-y-auto pb-36">
        <AlphabetIndexSection value="A">
          <strong dir="auto" className="inline-block w-8">
            A
          </strong>
          Ada Bell
        </AlphabetIndexSection>
        <AlphabetIndexSection value="B">
          <strong dir="auto" className="inline-block w-8">
            B
          </strong>
          Ben Ortiz
        </AlphabetIndexSection>
        <AlphabetIndexSection value="C">
          <strong dir="auto" className="inline-block w-8">
            C
          </strong>
          Cora Lee
        </AlphabetIndexSection>
        <AlphabetIndexSection value="D">
          <strong dir="auto" className="inline-block w-8">
            D
          </strong>
          Dara West
        </AlphabetIndexSection>
        <AlphabetIndexSection value="E">
          <strong dir="auto" className="inline-block w-8">
            E
          </strong>
          Eli Shaw
        </AlphabetIndexSection>
        <AlphabetIndexSection value="F">
          <strong dir="auto" className="inline-block w-8">
            F
          </strong>
          Fern Hall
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
