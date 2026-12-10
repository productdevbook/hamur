import {
  CarouselAutoplayControl,
  CarouselNext,
  CarouselPrevious,
  CarouselRoot,
  CarouselSlide,
  CarouselTab,
  CarouselTabList,
  CarouselValue,
  CarouselViewport,
} from '../../../../src/carousel'
import type { PartDef } from '../../renderer'

const part = (directive: PartDef['directive'], tag: string, outputs: PartDef['outputs'] = {}) =>
  ({ kind: 'part', directive, tag, outputs }) satisfies PartDef

export const Carousel = {
  Root: part(CarouselRoot, 'div', {
    onValueChange: ['valueChange', (event) => [event.value, event.details]],
    onValueChangeComplete: ['valueChangeComplete', (value) => [value]],
    onPlayingChange: ['playingChange', (event) => [event.playing, event.details]],
  }),
  Viewport: part(CarouselViewport, 'div'),
  Slide: part(CarouselSlide, 'div'),
  Previous: part(CarouselPrevious, 'button'),
  Next: part(CarouselNext, 'button'),
  AutoplayControl: part(CarouselAutoplayControl, 'button'),
  TabList: part(CarouselTabList, 'div'),
  Tab: part(CarouselTab, 'button'),
  Value: part(CarouselValue, 'span'),
}
