import '@angular/compiler'
import { Component } from '@angular/core'
import { afterEach, describe, it } from 'vitest'
import {
  MaskedInput,
  MaskedInputGuide,
  MaskedInputInput,
} from '../../angular/masked-input/masked-input.ts'
import * as styles from '../../styles/masked-input.ts'
import { cn } from '../../styles/utils.ts'
import {
  defaultValue,
  expectMaskedInput,
  expectTypingMovesGuide,
  label,
  mask,
} from '../masked-input-fixture.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

const classNames = {
  root: cn(styles.maskedInputClassName, 'mt-7'),
  input: styles.maskedInputInputClassName,
  guide: styles.maskedInputGuideClassName,
}

@Component({
  imports: [MaskedInput, MaskedInputGuide, MaskedInputInput],
  template: `
    <div uiMaskedInput [mask]="mask" [defaultValue]="defaultValue" [class]="'mt-7'">
      <input uiMaskedInputInput [attr.aria-label]="label" />
      <span uiMaskedInputGuide></span>
    </div>
  `,
})
class Example {
  readonly label = label
  readonly mask = mask
  readonly defaultValue = defaultValue
}

async function type(action: () => void) {
  action()
  await flush()
}

describe('MaskedInput', () => {
  it('renders the Input and the Guide after it with their classes and the template', async () => {
    await render(Example)
    await flush()
    await expectMaskedInput(classNames)
  })

  it('moves the Guide on as a digit is typed', async () => {
    await render(Example)
    await flush()
    await expectTypingMovesGuide(type)
  })
})
