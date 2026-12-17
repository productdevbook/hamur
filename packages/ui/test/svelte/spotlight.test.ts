import { afterEach, describe, it } from 'vitest'
import { buttonVariants } from '../../styles/button.ts'
import * as styles from '../../styles/spotlight.ts'
import { cn } from '../../styles/utils.ts'
import {
  commands,
  description,
  expectEnterCloses,
  expectOpen,
  expectTrigger,
  label,
  open,
  title,
  typeFilter,
} from '../spotlight-fixture.ts'
import SpotlightFixture from './fixtures/SpotlightFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'

afterEach(unmountAll)

const classNames = {
  trigger: cn(buttonVariants({ variant: 'outline' }), styles.spotlightTriggerClassName),
  backdrop: cn(styles.spotlightBackdropClassName),
  viewport: cn(styles.spotlightViewportClassName),
  popup: cn(styles.spotlightPopupClassName),
  title: cn(styles.spotlightTitleClassName),
  description: cn(styles.spotlightDescriptionClassName),
  input: cn(styles.spotlightInputClassName),
  list: cn(styles.spotlightListClassName),
  item: cn(styles.spotlightItemClassName),
  empty: cn(styles.spotlightEmptyClassName),
  status: cn(styles.spotlightStatusClassName),
  close: cn(buttonVariants({ variant: 'ghost', size: 'icon-sm' }), styles.spotlightCloseClassName),
}

const props = { title, description, label, commands }

describe('Spotlight', () => {
  it('renders only the trigger while closed', async () => {
    await mount(SpotlightFixture, props)
    expectTrigger(classNames)
  })

  it('opens a dialog with the input, the commands and the close button on the trigger', async () => {
    await mount(SpotlightFixture, props)
    await open(interact)
    expectOpen(classNames)
  })

  it('filters the commands as the user types', async () => {
    await mount(SpotlightFixture, props)
    await open(interact)
    await typeFilter(interact)
  })

  it('runs the first match on Enter and closes', async () => {
    await mount(SpotlightFixture, props)
    await open(interact)
    await typeFilter(interact)
    await expectEnterCloses(interact)
  })
})
