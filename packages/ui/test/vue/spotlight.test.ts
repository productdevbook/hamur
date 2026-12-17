import { h, nextTick } from 'vue'
import { afterEach, describe, it } from 'vitest'
import { buttonVariants } from '../../styles/button.ts'
import * as styles from '../../styles/spotlight.ts'
import { cn } from '../../styles/utils.ts'
import {
  Spotlight,
  SpotlightBackdrop,
  SpotlightClose,
  SpotlightCollection,
  SpotlightDescription,
  SpotlightEmpty,
  SpotlightInput,
  SpotlightItem,
  SpotlightList,
  SpotlightPopup,
  SpotlightPortal,
  SpotlightStatus,
  SpotlightTitle,
  SpotlightTrigger,
  SpotlightViewport,
} from '../../vue/spotlight'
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
import { unmountAll } from './mount.ts'
import { render } from './parts.ts'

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

async function act(action: () => void) {
  action()
  await nextTick()
}

const example = () =>
  h(Spotlight, { items: commands }, () => [
    h(SpotlightTrigger, null, () => 'Open palette'),
    h(SpotlightPortal, null, () => [
      h(SpotlightBackdrop),
      h(SpotlightViewport, null, () =>
        h(SpotlightPopup, null, () => [
          h(SpotlightTitle, null, () => title),
          h(SpotlightDescription, null, () => description),
          h(SpotlightInput, { 'aria-label': label }),
          h(SpotlightEmpty, null, () => 'No commands found.'),
          h(SpotlightList, null, () =>
            h(SpotlightCollection, null, {
              default: (command: string) =>
                h(SpotlightItem, { key: command, value: command }, () => command),
            }),
          ),
          h(SpotlightStatus, null, () => '3 results'),
          h(SpotlightClose),
        ]),
      ),
    ]),
  ])

describe('Spotlight', () => {
  it('renders only the trigger while closed', async () => {
    await render(example)
    expectTrigger(classNames)
  })

  it('opens a dialog with the input, the commands and the close button on the trigger', async () => {
    await render(example)
    await open(act)
    expectOpen(classNames)
  })

  it('filters the commands as the user types', async () => {
    await render(example)
    await open(act)
    await typeFilter(act)
  })

  it('runs the first match on Enter and closes', async () => {
    await render(example)
    await open(act)
    await typeFilter(act)
    await expectEnterCloses(act)
  })
})
