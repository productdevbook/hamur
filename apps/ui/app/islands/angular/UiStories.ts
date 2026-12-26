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
      <button uiStoriesAutoplayControl>
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d="M4 2l10 6-10 6z" />
        </svg>
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d="M3 2h4v12H3zM9 2h4v12H9z" />
        </svg>
      </button>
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
      <button uiStoriesPrevious>
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d="M10 2L4 8l6 6 1.5-1.5L7 8l4.5-4.5z" />
        </svg>
      </button>
      <button uiStoriesNext>
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d="M6 2l6 6-6 6-1.5-1.5L9 8 4.5 3.5z" />
        </svg>
      </button>
    </div>
  `,
})
export default class Example {}
