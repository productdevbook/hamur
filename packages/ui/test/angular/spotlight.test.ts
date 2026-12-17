import '@angular/compiler'
import { Component } from '@angular/core'
import type { Type } from '@angular/core'
import { afterEach, describe, expect, it, vi } from 'vitest'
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
} from '../../angular/spotlight/spotlight.ts'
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
import { renderTemplate } from './parts.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [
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
]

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
  await flush()
}

const template = `<ng-container uiSpotlight [items]="${JSON.stringify(commands).replaceAll('"', "'")}">
  <button uiSpotlightTrigger>Open palette</button>
  <ng-template uiSpotlightPortal>
    <div uiSpotlightBackdrop></div>
    <div uiSpotlightViewport>
      <div uiSpotlightPopup>
        <h2 uiSpotlightTitle>${title}</h2>
        <p uiSpotlightDescription>${description}</p>
        <input uiSpotlightInput aria-label="${label}" />
        <div uiSpotlightEmpty>No commands found.</div>
        <div uiSpotlightList>
          <ng-template uiSpotlightCollection let-command>
            <div uiSpotlightItem [value]="command">{{ command }}</div>
          </ng-template>
        </div>
        <div uiSpotlightStatus>3 results</div>
        <button uiSpotlightClose></button>
      </div>
    </div>
  </ng-template>
</ng-container>`

async function mount() {
  await renderTemplate(parts, template)
  await flush()
}

describe('Spotlight', () => {
  it('renders only the trigger while closed', async () => {
    await mount()
    expectTrigger(classNames)
  })

  it('opens a dialog with the input, the commands and the close button on the trigger', async () => {
    await mount()
    await open(act)
    expectOpen(classNames)
  })

  it('filters the commands as the user types', async () => {
    await mount()
    await open(act)
    await typeFilter(act)
  })

  it('runs the first match on Enter and closes', async () => {
    await mount()
    await open(act)
    await typeFilter(act)
    await expectEnterCloses(act)
  })

  it('closes the dialog on the close button', async () => {
    await mount()
    await open(act)
    await act(() => document.querySelector<HTMLElement>('[data-slot="spotlight-close"]')!.click())
    await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull())
  })
})
