import { afterEach, describe } from 'vitest'
import {
  AlphabetIndex,
  AlphabetIndexSection,
  AlphabetIndexList,
  AlphabetIndexItem,
} from '../../angular/alphabet-index/alphabet-index.ts'
import {
  alphabetIndexClassName,
  alphabetIndexSectionClassName,
  alphabetIndexListClassName,
  alphabetIndexItemClassName,
} from '../../styles/alphabet-index.ts'
import { itRendersParts } from './parts.ts'
import { unmountAll } from './render.ts'

afterEach(unmountAll)

describe('AlphabetIndex', () => {
  itRendersParts([
    {
      name: 'AlphabetIndex',
      imports: [AlphabetIndex],
      template: `<div uiAlphabetIndex class="mt-7"></div>`,
      slot: 'alphabet-index',
      tag: 'div',
      className: alphabetIndexClassName,
    },
    {
      name: 'AlphabetIndexSection',
      imports: [AlphabetIndex, AlphabetIndexSection],
      template: `<div uiAlphabetIndex><div uiAlphabetIndexSection value="a" class="mt-7"></div></div>`,
      slot: 'alphabet-index-section',
      tag: 'div',
      className: alphabetIndexSectionClassName,
    },
    {
      name: 'AlphabetIndexList',
      imports: [AlphabetIndex, AlphabetIndexList],
      template: `<div uiAlphabetIndex><div uiAlphabetIndexList class="mt-7"></div></div>`,
      slot: 'alphabet-index-list',
      tag: 'div',
      className: alphabetIndexListClassName,
    },
    {
      name: 'AlphabetIndexItem',
      imports: [AlphabetIndex, AlphabetIndexItem],
      template: `<div uiAlphabetIndex><button uiAlphabetIndexItem value="a" class="mt-7"></button></div>`,
      slot: 'alphabet-index-item',
      tag: 'button',
      className: alphabetIndexItemClassName,
    },
  ])
})
