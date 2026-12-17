import { afterEach, describe, it } from 'vitest'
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
} from '../../react/spotlight.tsx'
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
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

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

function Example() {
  return (
    <Spotlight items={commands}>
      <SpotlightTrigger>Open palette</SpotlightTrigger>
      <SpotlightPortal>
        <SpotlightBackdrop />
        <SpotlightViewport>
          <SpotlightPopup>
            <SpotlightTitle>{title}</SpotlightTitle>
            <SpotlightDescription>{description}</SpotlightDescription>
            <SpotlightInput aria-label={label} />
            <SpotlightEmpty>No commands found.</SpotlightEmpty>
            <SpotlightList>
              <SpotlightCollection>
                {(command: string) => (
                  <SpotlightItem key={command} value={command}>
                    {command}
                  </SpotlightItem>
                )}
              </SpotlightCollection>
            </SpotlightList>
            <SpotlightStatus>{'3 results'}</SpotlightStatus>
            <SpotlightClose />
          </SpotlightPopup>
        </SpotlightViewport>
      </SpotlightPortal>
    </Spotlight>
  )
}

describe('Spotlight', () => {
  it('renders only the trigger while closed', async () => {
    await render(<Example />)
    expectTrigger(classNames)
  })

  it('opens a dialog with the input, the commands and the close button on the trigger', async () => {
    await render(<Example />)
    await open(interact)
    expectOpen(classNames)
  })

  it('filters the commands as the user types', async () => {
    await render(<Example />)
    await open(interact)
    await typeFilter(interact)
  })

  it('runs the first match on Enter and closes', async () => {
    await render(<Example />)
    await open(interact)
    await typeFilter(interact)
    await expectEnterCloses(interact)
  })
})
