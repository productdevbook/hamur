import { h } from 'vue'
import { afterEach, describe, it } from 'vitest'
import * as styles from '../../styles/masked-input.ts'
import { cn } from '../../styles/utils.ts'
import { MaskedInput, MaskedInputGuide, MaskedInputInput } from '../../vue/masked-input'
import {
  defaultValue,
  expectMaskedInput,
  expectTypingMovesGuide,
  label,
  mask,
} from '../masked-input-fixture.ts'
import { unmountAll } from './mount.ts'
import { render } from './parts.ts'

afterEach(unmountAll)

const classNames = {
  root: cn(styles.maskedInputClassName, 'mt-7'),
  input: styles.maskedInputInputClassName,
  guide: styles.maskedInputGuideClassName,
}

const example = () =>
  h(MaskedInput, { class: 'mt-7', mask, defaultValue }, () => [
    h(MaskedInputInput, { 'aria-label': label }),
    h(MaskedInputGuide),
  ])

describe('MaskedInput', () => {
  it('renders the Input and the Guide after it with their classes and the template', async () => {
    await render(example)
    await expectMaskedInput(classNames)
  })

  it('moves the Guide on as a digit is typed', async () => {
    await render(example)
    await expectTypingMovesGuide()
  })
})
