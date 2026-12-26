import { Component } from '@angular/core'
import {
  Stories,
  StoriesAutoplayControl,
  StoriesItem,
  StoriesNext,
  StoriesPrevious,
  StoriesProgress,
  StoriesProgressSegment,
  StoriesViewport,
} from '@hamur/ui/angular/stories/stories'

@Component({
  selector: 'ui-stories-demo',
  imports: [
    Stories,
    StoriesAutoplayControl,
    StoriesItem,
    StoriesNext,
    StoriesPrevious,
    StoriesProgress,
    StoriesProgressSegment,
    StoriesViewport,
  ],
  template: `
    <div uiStories [count]="3" aria-label="Lisbon walk">
      <div uiStoriesProgress>
        <div uiStoriesProgressSegment [index]="0"></div>
        <div uiStoriesProgressSegment [index]="1"></div>
        <div uiStoriesProgressSegment [index]="2"></div>
      </div>
      <button uiStoriesAutoplayControl></button>
      <div uiStoriesViewport>
        <div
          uiStoriesItem
          [index]="0"
          class="bg-linear-to-b from-amber-300 via-orange-700 to-stone-950"
        >
          <strong class="text-xl">Market morning</strong>
          <p>The stalls open at seven.</p>
        </div>
        <div
          uiStoriesItem
          [index]="1"
          class="bg-linear-to-b from-teal-300 via-teal-800 to-slate-950"
        >
          <strong class="text-xl">The old town</strong>
          <p>Take the tram up the hill.</p>
        </div>
        <div
          uiStoriesItem
          [index]="2"
          class="bg-linear-to-b from-rose-300 via-purple-800 to-indigo-950"
        >
          <strong class="text-xl">Dusk at the harbor</strong>
          <p>Catch the last ferry at nine.</p>
        </div>
      </div>
      <button uiStoriesPrevious></button>
      <button uiStoriesNext></button>
    </div>
  `,
})
export default class Example {}
