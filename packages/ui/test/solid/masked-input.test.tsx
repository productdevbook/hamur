import { afterEach, describe, it } from 'vitest'
import { MaskedInput, MaskedInputGuide, MaskedInputInput } from '../../solid/masked-input.tsx'
import * as styles from '../../styles/masked-input.ts'
import { cn } from '../../styles/utils.ts'
import {
  defaultValue,
  expectMaskedInput,
  expectTypingMovesGuide,
  label,
  mask,
} from '../masked-input-fixture.ts'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

const classNames = {
  root: cn(styles.maskedInputClassName, 'mt-7'),
  input: styles.maskedInputInputClassName,
  guide: styles.maskedInputGuideClassName,
}

function Example() {
  return (
    <MaskedInput class="mt-7" mask={mask} defaultValue={defaultValue}>
      <MaskedInputInput aria-label={label} />
      <MaskedInputGuide />
    </MaskedInput>
  )
}

describe('MaskedInput', () => {
  it('renders the Input and the Guide after it with their classes and the template', async () => {
    await render(() => <Example />)
    await expectMaskedInput(classNames)
  })

  it('moves the Guide on as a digit is typed', async () => {
    await render(() => <Example />)
    await expectTypingMovesGuide(interact)
  })
})
