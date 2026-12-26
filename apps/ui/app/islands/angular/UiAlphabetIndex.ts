import { Component } from '@angular/core'
import {
  AlphabetIndex,
  AlphabetIndexSection,
  AlphabetIndexList,
  AlphabetIndexItem,
  AlphabetIndexBubble,
} from '@hamur/ui/angular/alphabet-index/alphabet-index'

@Component({
  selector: 'ui-alphabet-index-demo',
  imports: [
    AlphabetIndex,
    AlphabetIndexSection,
    AlphabetIndexList,
    AlphabetIndexItem,
    AlphabetIndexBubble,
  ],
  template: `
    <div uiAlphabetIndex class="w-sm max-w-full">
      <div class="h-52 min-w-0 flex-1 overflow-y-auto pb-36">
        <div uiAlphabetIndexSection value="A">
          <strong dir="auto" class="inline-block w-8">A</strong>Ada Bell
        </div>
        <div uiAlphabetIndexSection value="B">
          <strong dir="auto" class="inline-block w-8">B</strong>Ben Ortiz
        </div>
        <div uiAlphabetIndexSection value="C">
          <strong dir="auto" class="inline-block w-8">C</strong>Cora Lee
        </div>
        <div uiAlphabetIndexSection value="D">
          <strong dir="auto" class="inline-block w-8">D</strong>Dara West
        </div>
        <div uiAlphabetIndexSection value="E">
          <strong dir="auto" class="inline-block w-8">E</strong>Eli Shaw
        </div>
        <div uiAlphabetIndexSection value="F">
          <strong dir="auto" class="inline-block w-8">F</strong>Fern Hall
        </div>
      </div>
      <div uiAlphabetIndexList>
        <button uiAlphabetIndexItem value="A">A</button>
        <button uiAlphabetIndexItem value="B">B</button>
        <button uiAlphabetIndexItem value="C">C</button>
        <button uiAlphabetIndexItem value="D">D</button>
        <button uiAlphabetIndexItem value="E">E</button>
        <button uiAlphabetIndexItem value="F">F</button>
        <div uiAlphabetIndexBubble></div>
      </div>
    </div>
  `,
})
export default class Example {}
