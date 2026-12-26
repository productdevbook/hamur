import { afterEach, describe } from 'vitest'
import {
  AlphabetIndex,
  AlphabetIndexSection,
  AlphabetIndexList,
  AlphabetIndexItem,
} from '../../svelte/alphabet-index'
import {
  alphabetIndexClassName,
  alphabetIndexSectionClassName,
  alphabetIndexListClassName,
  alphabetIndexItemClassName,
} from '../../styles/alphabet-index.ts'
import { itRendersParts } from './parts.ts'
import { unmountAll } from './mount.ts'

afterEach(unmountAll)

describe('AlphabetIndex', () => {
  itRendersParts([
    {
      name: 'AlphabetIndex',
      Component: AlphabetIndex,
      slot: 'alphabet-index',
      tag: 'div',
      className: alphabetIndexClassName,
    },
    {
      name: 'AlphabetIndexSection',
      Component: AlphabetIndexSection,
      props: { value: 'a' },
      wrap: { Component: AlphabetIndex },
      slot: 'alphabet-index-section',
      tag: 'div',
      className: alphabetIndexSectionClassName,
    },
    {
      name: 'AlphabetIndexList',
      Component: AlphabetIndexList,
      wrap: { Component: AlphabetIndex },
      slot: 'alphabet-index-list',
      tag: 'div',
      className: alphabetIndexListClassName,
    },
    {
      name: 'AlphabetIndexItem',
      Component: AlphabetIndexItem,
      props: { value: 'a' },
      wrap: { Component: AlphabetIndex },
      slot: 'alphabet-index-item',
      tag: 'button',
      className: alphabetIndexItemClassName,
    },
  ])
})
