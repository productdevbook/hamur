import { afterEach, describe, it } from 'vitest'
import * as styles from '../../styles/masked-input.ts'
import { cn } from '../../styles/utils.ts'
import {
  defaultValue,
  expectMaskedInput,
  expectTypingMovesGuide,
  label,
  mask,
} from '../masked-input-fixture.ts'
import MaskedInputFixture from './fixtures/MaskedInputFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'

afterEach(unmountAll)

const classNames = {
  root: cn(styles.maskedInputClassName, 'mt-7'),
  input: styles.maskedInputInputClassName,
  guide: styles.maskedInputGuideClassName,
}

const props = { label, mask, defaultValue }

describe('MaskedInput', () => {
  it('renders the Input and the Guide after it with their classes and the template', async () => {
    await mount(MaskedInputFixture, props)
    await expectMaskedInput(classNames)
  })

  it('moves the Guide on as a digit is typed', async () => {
    await mount(MaskedInputFixture, props)
    await expectTypingMovesGuide(interact)
  })
})
