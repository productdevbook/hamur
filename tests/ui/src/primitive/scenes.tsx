import { AlertDialog } from '@base-ui/react/alert-dialog'
import { Autocomplete } from '@base-ui/react/autocomplete'
import { Combobox } from '@base-ui/react/combobox'
import { ContextMenu } from '@base-ui/react/context-menu'
import { Listbox } from '@base-ui/react/listbox'
import { Menu } from '@base-ui/react/menu'
import { NavigationMenu } from '@base-ui/react/navigation-menu'
import { Select } from '@base-ui/react/select'
import { FileUpload } from '@base-ui/react/file-upload'
import { ImageCropper } from '@base-ui/react/image-cropper'
import { Lightbox } from '@base-ui/react/lightbox'
import { CalendarHeatmap } from '@base-ui/react/calendar-heatmap'
import { AvailabilityGrid } from '@base-ui/react/availability-grid'
import { MediaPlayer } from '@base-ui/react/media-player'
import { ScrollArea } from '@base-ui/react/scroll-area'
import { Treegrid } from '@base-ui/react/treegrid'
import { act, fireEvent } from '@mui/internal-test-utils'
import { Cascader } from '@base-ui/react/cascader'
import { MentionInput } from '@base-ui/react/mention-input'
import * as SpotlightModule from '@base-ui/react/spotlight'
import { Toast } from '@base-ui/react/toast'
import { TimePicker } from '@base-ui/react/time-picker'
import { TimeRangePicker } from '@base-ui/react/time-range-picker'
import { Tree } from '@base-ui/react/tree'
import { TreeSelect } from '@base-ui/react/tree-select'
import { PhoneInput } from '@base-ui/react/phone-input'
import { metadata as phoneMetadata } from '../phone-input/fixtures'
import { focus as focusMention, type as typeMention } from '../mention-input/fixtures'
import {
  TokenField,
  focus as focusTokenField,
  type as typeTokenField,
} from '../token-field/fixtures'
import { OTPField } from '@base-ui/react/otp-field'
import { Popover } from '@base-ui/react/popover'
import { Citation } from '@base-ui/react/citation'
import { PreviewCard } from '@base-ui/react/preview-card'
import { Tooltip } from '@base-ui/react/tooltip'
import { TruncatedText } from '@base-ui/react/truncated-text'
import * as React from 'react'
import {
  Camera,
  firstFrame as cameraFrame,
  installCamera,
  press as pressCamera,
  restoreCameras,
  takePhoto,
} from '../camera-capture/fixtures'
import { builders } from '../ssr-html/builders'

type UserEvent = {
  click: (element: Element) => Promise<void>
  type: (element: Element, text: string) => Promise<void>
  keyboard: (keys: string) => Promise<void>
  hover: (element: Element) => Promise<void>
  dblClick: (element: Element) => Promise<void>
}

const phoneTree = () => (
  <PhoneInput.Root metadata={phoneMetadata} locale="en" defaultCountry="TR">
    <PhoneInput.Trigger aria-label="Country">
      <PhoneInput.Value />
    </PhoneInput.Trigger>
    <PhoneInput.Input aria-label="Phone" />
    <PhoneInput.Portal>
      <PhoneInput.Positioner>
        <PhoneInput.Popup>
          <PhoneInput.Search aria-label="Search countries" />
          <PhoneInput.Empty>No country found</PhoneInput.Empty>
          <PhoneInput.List>
            {(region: string) => (
              <PhoneInput.Item key={region} value={region}>
                {region}
              </PhoneInput.Item>
            )}
          </PhoneInput.List>
        </PhoneInput.Popup>
      </PhoneInput.Positioner>
    </PhoneInput.Portal>
  </PhoneInput.Root>
)

async function openPhonePicker(user: UserEvent) {
  await user.click(slot('phone-input-trigger'))
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 200))
  })
}

const slot = (name: string) => document.querySelector(`[data-slot="${name}"]`) as HTMLElement

/**
 * A tree that shows parts the default tree of `builders` leaves out, because they render only in
 * another state, with more props, or inside parts the default tree does not use. `parts` lists the
 * parts it shows (`Part (vue, solid)` for the frameworks named), `props` are the builder's props,
 * `browser` runs it in a browser only, `tree` replaces the builder, `setup` runs before the render and returns what undoes it, and
 * `act` runs after it.
 */
export interface Scene {
  parts: string[]
  /** The scene needs layout or a media stack jsdom has: it runs in a browser only. */
  browser?: true
  props?: Record<string, unknown>
  tree?: () => React.ReactElement
  setup?: () => () => void
  act?: (context: { user: UserEvent }) => Promise<void>
}

/** A browser that cannot record, as jsdom is one. */
function noMediaRecorder() {
  const original = window.MediaRecorder
  Object.assign(window, { MediaRecorder: undefined })
  return () => {
    Object.assign(window, { MediaRecorder: original })
  }
}

/** `window.Image` as a test double that loads every source (the Avatar and ImageCropper use it). */
function loadingImages() {
  const original = window.Image
  class LoadedImage {
    onload: (() => void) | null = null
    onerror: (() => void) | null = null
    complete = false
    naturalWidth = 0
    referrerPolicy = ''
    crossOrigin: string | null = null
    sizes = ''
    srcset = ''
    set src(_value: string) {
      queueMicrotask(() => {
        this.complete = true
        this.naturalWidth = 10
        this.onload?.()
      })
    }
  }
  window.Image = LoadedImage as unknown as typeof Image
  return () => {
    window.Image = original
  }
}

/** `URL.createObjectURL` where jsdom has none (the FileUpload preview reads it). */
function objectUrls() {
  if (typeof URL.createObjectURL === 'function') return () => {}
  const original = { create: URL.createObjectURL, revoke: URL.revokeObjectURL }
  URL.createObjectURL = () => 'blob:preview'
  URL.revokeObjectURL = () => {}
  return () => {
    URL.createObjectURL = original.create
    URL.revokeObjectURL = original.revoke
  }
}

/** A body whose pointer lock request is granted (jsdom and a headless browser deny it). */
function pointerLock() {
  const body = document.body as unknown as { requestPointerLock?: () => Promise<void> }
  const original = body.requestPointerLock
  body.requestPointerLock = async () => {}
  return () => {
    if (original) body.requestPointerLock = original
    else delete body.requestPointerLock
  }
}

/** A one-pixel PNG as a data URL (the ImageCropper loads its image before it draws the Area). */
function pixel() {
  const canvas = document.createElement('canvas')
  canvas.width = 4
  canvas.height = 4
  return canvas.toDataURL('image/png')
}

/** An image file a browser can decode (jsdom decodes nothing, so its bytes do not matter). */
function pngFile() {
  const url = pixel()
  const bytes = url?.startsWith('data:image/png;base64,')
    ? Uint8Array.from(atob(url.split(',')[1]), (char) => char.charCodeAt(0))
    : new Uint8Array([1])
  return new File([bytes], 'photo.png', { type: 'image/png' })
}

const NOOP = () => {}
const { Spotlight } = SpotlightModule as Record<string, any>

const ariaGroups = [{ value: 'People', items: ['alice', 'bob'] }]

const viewTrigger = (id: string) => `${id}-view-trigger`

/** The scenes of a field that suggests items: Mention Input and Token Field have the same parts. */
const suggestionScenes = (Field: any, write: (text: string) => Promise<void>): Scene[] => [
  {
    parts: ['Arrow', 'Empty', 'List', 'Popup', 'Portal', 'Positioner'],
    tree: () => (
      <Field.Root items={[{ id: 'alice', label: 'Alice' }]}>
        <Field.Input data-testid="input" aria-label="Comment" />
        <Field.Portal>
          <Field.Positioner>
            <Field.Popup>
              <Field.Arrow />
              <Field.Empty>None</Field.Empty>
              <Field.List aria-label="People">
                {(item: { id: string; label: string }) => (
                  <Field.Item key={item.id} value={item}>
                    {item.label}
                  </Field.Item>
                )}
              </Field.List>
            </Field.Popup>
          </Field.Positioner>
        </Field.Portal>
      </Field.Root>
    ),
    act: async () => {
      await write('@zz')
    },
  },
  {
    parts: ['Item'],
    tree: () => (
      <Field.Root items={[{ id: 'alice', label: 'Alice' }]}>
        <Field.Input data-testid="input" aria-label="Comment" />
        <Field.Portal>
          <Field.Positioner>
            <Field.Popup>
              <Field.List aria-label="People">
                {(item: { id: string; label: string }) => (
                  <Field.Item key={item.id} value={item}>
                    {item.label}
                  </Field.Item>
                )}
              </Field.List>
            </Field.Popup>
          </Field.Positioner>
        </Field.Portal>
      </Field.Root>
    ),
    act: async () => {
      await write('@')
    },
  },
  {
    parts: ['Group', 'GroupLabel', 'Row', 'Separator'],
    tree: () => (
      <Field.Root items={ariaGroups}>
        <Field.Input data-testid="input" aria-label="Comment" />
        <Field.Portal>
          <Field.Positioner>
            <Field.Popup>
              <Field.List aria-label="People">
                {(group: { value: string; items: string[] }) => (
                  <Field.Group key={group.value} items={group.items}>
                    <Field.GroupLabel>{group.value}</Field.GroupLabel>
                    <Field.Collection>
                      {(person: string) => (
                        <Field.Row key={person}>
                          <Field.Item value={person}>{person}</Field.Item>
                        </Field.Row>
                      )}
                    </Field.Collection>
                    <Field.Separator />
                  </Field.Group>
                )}
              </Field.List>
            </Field.Popup>
          </Field.Positioner>
        </Field.Portal>
      </Field.Root>
    ),
    act: async () => {
      await write('@')
    },
  },
]

export const scenes: Record<string, Scene[]> = {
  'camera-capture': [
    {
      parts: ['ErrorMessage'],
      setup: () => {
        installCamera({ auto: 'refuse' })
        return restoreCameras
      },
      tree: () => <Camera />,
      act: async () => {
        await pressCamera('start')
      },
    },
    {
      parts: ['Video', 'CaptureTrigger', 'StopTrigger', 'DeviceSelect'],
      setup: () => {
        installCamera({ auto: 'grant' })
        return restoreCameras
      },
      tree: () => <Camera />,
      act: async () => {
        await pressCamera('start')
      },
    },
    {
      parts: ['Preview', 'RetakeTrigger', 'ConfirmTrigger'],
      setup: () => {
        installCamera({ auto: 'grant' })
        return restoreCameras
      },
      tree: () => <Camera />,
      act: async () => {
        await pressCamera('start')
        await cameraFrame()
        await takePhoto()
      },
    },
  ],
  'loading-overlay': [{ parts: ['Overlay'], props: { keepMounted: true } }],
  'alphabet-index': [
    {
      parts: ['Bubble'],
      browser: true,
      act: async () => {
        const list = slot('alphabet-index-list')
        const box = list.querySelector('button')!.getBoundingClientRect()
        await act(async () => {
          list.dispatchEvent(
            new PointerEvent('pointerdown', {
              bubbles: true,
              pointerId: 1,
              pointerType: 'mouse',
              isPrimary: true,
              width: 10,
              height: 10,
              pressure: 0.5,
              clientY: box.top + box.height / 2,
            }),
          )
        })
      },
    },
  ],
  'reasoning-disclosure': [{ parts: ['Panel', 'Viewport'], props: { defaultOpen: true } }],
  spotlight: [
    {
      parts: ['Description', 'Group', 'GroupLabel', 'Separator', 'Viewport'],
      tree: () => (
        <Spotlight.Root items={ariaGroups} open>
          <Spotlight.Trigger>Open</Spotlight.Trigger>
          <Spotlight.Portal>
            <Spotlight.Backdrop />
            <Spotlight.Viewport>
              <Spotlight.Popup>
                <Spotlight.Title>Commands</Spotlight.Title>
                <Spotlight.Description>Search the commands</Spotlight.Description>
                <Spotlight.Input aria-label="Search" />
                <Spotlight.List>
                  <Spotlight.Collection>
                    {(group: { value: string; items: string[] }) => (
                      <Spotlight.Group key={group.value} items={group.items}>
                        <Spotlight.GroupLabel>{group.value}</Spotlight.GroupLabel>
                        <Spotlight.Collection>
                          {(item: string) => (
                            <Spotlight.Item key={item} value={item}>
                              {item}
                            </Spotlight.Item>
                          )}
                        </Spotlight.Collection>
                        <Spotlight.Separator />
                      </Spotlight.Group>
                    )}
                  </Spotlight.Collection>
                </Spotlight.List>
              </Spotlight.Popup>
            </Spotlight.Viewport>
          </Spotlight.Portal>
        </Spotlight.Root>
      ),
    },
  ],
  'phone-input': [
    {
      parts: ['Value', 'Empty', 'List', 'Popup', 'Portal', 'Positioner', 'Search'],
      tree: () => phoneTree(),
      act: async ({ user }) => {
        await openPhonePicker(user)
        await user.type(slot('phone-input-input'), 'zzzz')
      },
    },
    {
      parts: ['Item'],
      tree: () => phoneTree(),
      act: async ({ user }) => {
        await openPhonePicker(user)
      },
    },
  ],
  'mention-input': suggestionScenes(MentionInput, async (text) => {
    await focusMention(slot('mention-input-input'))
    await typeMention(text, slot('mention-input-input') as HTMLTextAreaElement)
  }),
  'token-field': suggestionScenes(TokenField, async (text) => {
    await focusTokenField()
    await typeTokenField(text)
  }),
  'tree-select': [
    {
      parts: ['Group', 'ItemIndicator'],
      props: { defaultValue: 'a', defaultExpanded: ['a'] },
    },
    {
      parts: ['Arrow', 'Backdrop'],
      tree: () => (
        <TreeSelect.Root open>
          <TreeSelect.Trigger aria-label="File">
            <TreeSelect.Value />
          </TreeSelect.Trigger>
          <TreeSelect.Portal>
            <TreeSelect.Backdrop />
            <TreeSelect.Positioner>
              <TreeSelect.Popup>
                <TreeSelect.Arrow />
                <TreeSelect.Tree aria-label="Files" />
              </TreeSelect.Popup>
            </TreeSelect.Positioner>
          </TreeSelect.Portal>
        </TreeSelect.Root>
      ),
    },
    {
      parts: ['Empty'],
      act: async ({ user }) => {
        await user.type(slot('tree-select-input'), 'zzz')
      },
    },
  ],
  cascader: [
    { parts: ['Clear', 'ItemIndicator'], props: { defaultValue: 'asia' } },
    {
      parts: ['Arrow', 'Backdrop'],
      tree: () => (
        <Cascader.Root open items={['asia']}>
          <Cascader.Trigger aria-label="Place">
            <Cascader.Value />
          </Cascader.Trigger>
          <Cascader.Portal>
            <Cascader.Backdrop />
            <Cascader.Positioner>
              <Cascader.Popup>
                <Cascader.Arrow />
              </Cascader.Popup>
            </Cascader.Positioner>
          </Cascader.Portal>
        </Cascader.Root>
      ),
    },
    {
      parts: ['Empty'],
      act: async ({ user }) => {
        await user.type(slot('cascader-input'), 'zzz')
      },
    },
  ],
  'transfer-list': [
    { parts: ['Filter'], props: { filters: true } },
    { parts: ['ItemIndicator'], props: { selection: ['Leather seats'] } },
  ],
  calendar: [
    {
      parts: ['Month', 'MonthGrid'],
      act: async ({ user }) => user.click(slot(viewTrigger('calendar'))),
    },
    {
      parts: ['Year', 'YearGrid'],
      act: async ({ user }) => {
        await user.click(slot(viewTrigger('calendar')))
        await user.click(slot(viewTrigger('calendar')))
      },
    },
  ],
  'range-calendar': [
    {
      parts: ['Month', 'MonthGrid'],
      act: async ({ user }) => user.click(slot(viewTrigger('range-calendar'))),
    },
    {
      parts: ['Year', 'YearGrid'],
      act: async ({ user }) => {
        await user.click(slot(viewTrigger('range-calendar')))
        await user.click(slot(viewTrigger('range-calendar')))
      },
    },
  ],
  'month-calendar': [
    {
      parts: ['Year', 'YearGrid'],
      act: async ({ user }) => user.click(slot(viewTrigger('month-calendar'))),
    },
  ],
  'month-range-calendar': [
    {
      parts: ['Year', 'YearGrid'],
      act: async ({ user }) => user.click(slot(viewTrigger('month-range-calendar'))),
    },
  ],
  citation: [
    {
      parts: ['Viewport', 'Previous', 'Next'],
      tree: () => (
        <Citation.Root
          sources={[
            { id: 'alpha', title: 'Alpha' },
            { id: 'beta', title: 'Beta' },
          ]}
        >
          <Citation.Trigger sources={['alpha', 'beta']} />
          <Citation.Portal>
            <Citation.Positioner>
              <Citation.Popup>
                <Citation.Viewport>
                  <Citation.Previous />
                  <Citation.Next />
                </Citation.Viewport>
              </Citation.Popup>
            </Citation.Positioner>
          </Citation.Portal>
        </Citation.Root>
      ),
      act: async ({ user }) => user.click(slot('citation-trigger')),
    },
  ],
  popover: [
    {
      parts: ['Viewport'],
      tree: () => (
        <Popover.Root open>
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <Popover.Viewport>Content</Popover.Viewport>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ),
    },
  ],
  'truncated-text': [
    {
      parts: ['Portal', 'Positioner', 'Popup', 'Arrow'],
      browser: true,
      tree: () => (
        <div style={{ width: 60 }}>
          <TruncatedText.Root open>
            <TruncatedText.Text>A text far too long for its box</TruncatedText.Text>
            <TruncatedText.Portal>
              <TruncatedText.Positioner>
                <TruncatedText.Popup>
                  <TruncatedText.Arrow />
                </TruncatedText.Popup>
              </TruncatedText.Positioner>
            </TruncatedText.Portal>
          </TruncatedText.Root>
        </div>
      ),
    },
  ],
  tooltip: [
    {
      parts: ['Viewport'],
      tree: () => (
        <Tooltip.Root open>
          <Tooltip.Trigger>Open</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>
                <Tooltip.Viewport>Tip</Tooltip.Viewport>
              </Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ),
    },
  ],
  'preview-card': [
    {
      parts: ['Viewport'],
      tree: () => (
        <PreviewCard.Root open>
          <PreviewCard.Trigger href="#">Open</PreviewCard.Trigger>
          <PreviewCard.Portal>
            <PreviewCard.Positioner>
              <PreviewCard.Popup>
                <PreviewCard.Viewport>Card</PreviewCard.Viewport>
              </PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      ),
    },
  ],
  'alert-dialog': [
    {
      parts: ['Viewport'],
      tree: () => (
        <AlertDialog.Root open>
          <AlertDialog.Trigger>Open</AlertDialog.Trigger>
          <AlertDialog.Portal>
            <AlertDialog.Viewport>
              <AlertDialog.Popup>
                <AlertDialog.Title>Title</AlertDialog.Title>
              </AlertDialog.Popup>
            </AlertDialog.Viewport>
          </AlertDialog.Portal>
        </AlertDialog.Root>
      ),
    },
  ],
  avatar: [
    { parts: ['Fallback'], props: { fallback: true } },
    { parts: ['Image'], props: { src: 'ada.png' }, setup: loadingImages },
  ],
  progress: [{ parts: ['Label'], props: { label: true } }],
  meter: [{ parts: ['Label'], props: { label: true } }],
  slider: [{ parts: ['Label'], props: { label: true } }],
  checkbox: [{ parts: ['Indicator'], props: { keepMounted: true } }],
  radio: [{ parts: ['Indicator'], props: { keepMounted: true } }],
  field: [
    { parts: ['Error'], props: { match: true } },
    { parts: ['Item'], props: { item: true } },
  ],
  fieldset: [{ parts: ['Legend'], props: { legend: true } }],
  'otp-field': [
    { parts: ['Input'], props: { length: 4 } },
    {
      parts: ['Separator'],
      tree: () => (
        <OTPField.Root length={4} onValueChange={NOOP}>
          <OTPField.Input />
          <OTPField.Input />
          <OTPField.Separator />
          <OTPField.Input />
          <OTPField.Input />
        </OTPField.Root>
      ),
    },
  ],
  accordion: [{ parts: ['Panel'], props: { defaultValue: ['a'] } }],
  listbox: [
    { parts: ['ItemIndicator'], props: { keepMounted: true } },
    {
      parts: ['Empty'],
      tree: () => (
        <Listbox.Root>
          <Listbox.Empty>None</Listbox.Empty>
        </Listbox.Root>
      ),
    },
  ],
  'context-menu': [
    {
      parts: ['Arrow', 'Backdrop'],
      tree: () => (
        <ContextMenu.Root open>
          <ContextMenu.Trigger>Area</ContextMenu.Trigger>
          <ContextMenu.Portal>
            <ContextMenu.Backdrop />
            <ContextMenu.Positioner>
              <ContextMenu.Popup>
                <ContextMenu.Arrow />
                <Menu.Item>Copy</Menu.Item>
              </ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>
      ),
    },
  ],
  select: [
    {
      parts: ['ItemIndicator', 'ScrollDownArrow', 'ScrollUpArrow', 'Separator'],
      tree: () => (
        <Select.Root open defaultValue="a">
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.ScrollUpArrow keepMounted />
                <Select.List>
                  <Select.Item value="a">
                    <Select.ItemText>a</Select.ItemText>
                    <Select.ItemIndicator />
                  </Select.Item>
                  <Select.Separator />
                  <Select.Item value="b">
                    <Select.ItemText>b</Select.ItemText>
                  </Select.Item>
                </Select.List>
                <Select.ScrollDownArrow keepMounted />
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ),
    },
  ],
  combobox: [
    {
      parts: [
        'Arrow',
        'Backdrop',
        'Chip',
        'ChipRemove',
        'Chips',
        'Clear',
        'ItemIndicator',
        'Status',
      ],
      tree: () => (
        <Combobox.Root items={['a', 'b', 'c']} multiple defaultValue={['a']} open>
          <Combobox.InputGroup>
            <Combobox.Value>
              {(value: string[]) => (
                <Combobox.Chips>
                  {value.map((letter) => (
                    <Combobox.Chip key={letter} aria-label={letter}>
                      {letter}
                      <Combobox.ChipRemove aria-label={`Remove ${letter}`} />
                    </Combobox.Chip>
                  ))}
                  <Combobox.Input aria-label="Letters" />
                </Combobox.Chips>
              )}
            </Combobox.Value>
            <Combobox.Clear />
          </Combobox.InputGroup>
          <Combobox.Portal>
            <Combobox.Backdrop />
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.Arrow />
                <Combobox.Status>2 results</Combobox.Status>
                <Combobox.List>
                  {(value: string) => (
                    <Combobox.Item key={value} value={value}>
                      {value}
                      <Combobox.ItemIndicator />
                    </Combobox.Item>
                  )}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ),
    },
    {
      parts: ['Group', 'GroupLabel', 'Row', 'Separator'],
      tree: () => (
        <Combobox.Root items={[{ value: 'Letters', items: ['a', 'b'] }]} open>
          <Combobox.Input aria-label="Letter" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(group: { value: string; items: string[] }) => (
                    <Combobox.Group key={group.value} items={group.items}>
                      <Combobox.GroupLabel>{group.value}</Combobox.GroupLabel>
                      <Combobox.Collection>
                        {(letter: string) => (
                          <Combobox.Row key={letter}>
                            <Combobox.Item value={letter}>{letter}</Combobox.Item>
                          </Combobox.Row>
                        )}
                      </Combobox.Collection>
                      <Combobox.Separator />
                    </Combobox.Group>
                  )}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ),
    },
    {
      parts: ['Label'],
      tree: () => (
        <Combobox.Root items={['a', 'b']}>
          <Combobox.Label>Letter</Combobox.Label>
          <Combobox.Trigger>Open</Combobox.Trigger>
        </Combobox.Root>
      ),
    },
  ],
  autocomplete: [
    {
      parts: ['Arrow', 'Backdrop', 'Clear', 'Group', 'GroupLabel', 'Row', 'Separator', 'Status'],
      tree: () => (
        <Autocomplete.Root items={[{ value: 'Letters', items: ['a', 'b'] }]} open defaultValue="a">
          <Autocomplete.InputGroup>
            <Autocomplete.Input aria-label="Letter" />
            <Autocomplete.Clear />
          </Autocomplete.InputGroup>
          <Autocomplete.Portal>
            <Autocomplete.Backdrop />
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.Arrow />
                <Autocomplete.Status>2 results</Autocomplete.Status>
                <Autocomplete.List>
                  {(group: { value: string; items: string[] }) => (
                    <Autocomplete.Group key={group.value} items={group.items}>
                      <Autocomplete.GroupLabel>{group.value}</Autocomplete.GroupLabel>
                      <Autocomplete.Collection>
                        {(letter: string) => (
                          <Autocomplete.Row key={letter}>
                            <Autocomplete.Item value={letter}>{letter}</Autocomplete.Item>
                          </Autocomplete.Row>
                        )}
                      </Autocomplete.Collection>
                      <Autocomplete.Separator />
                    </Autocomplete.Group>
                  )}
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ),
    },
  ],
  toast: [
    {
      parts: ['Arrow', 'Portal', 'Positioner'],
      tree: () => {
        const toast = {
          id: 'toast',
          title: 'Title',
          description: 'Description',
          positionerProps: { anchor: document.body },
        }
        return (
          <Toast.Provider>
            <Toast.Portal>
              <Toast.Viewport>
                <Toast.Positioner toast={toast}>
                  <Toast.Root toast={toast}>
                    <Toast.Arrow />
                    <Toast.Content>
                      <Toast.Title />
                    </Toast.Content>
                  </Toast.Root>
                </Toast.Positioner>
              </Toast.Viewport>
            </Toast.Portal>
          </Toast.Provider>
        )
      },
    },
  ],
  'navigation-menu': [
    {
      parts: ['Arrow', 'Backdrop', 'Content', 'Popup', 'Portal', 'Positioner', 'Viewport'],
      tree: () => (
        <NavigationMenu.Root defaultValue="item-1">
          <NavigationMenu.List>
            <NavigationMenu.Item value="item-1">
              <NavigationMenu.Trigger>item-1</NavigationMenu.Trigger>
              <NavigationMenu.Content>
                <NavigationMenu.Link href="#one">One</NavigationMenu.Link>
              </NavigationMenu.Content>
            </NavigationMenu.Item>
          </NavigationMenu.List>
          <NavigationMenu.Portal>
            <NavigationMenu.Backdrop />
            <NavigationMenu.Positioner>
              <NavigationMenu.Popup>
                <NavigationMenu.Arrow />
                <NavigationMenu.Viewport />
              </NavigationMenu.Popup>
            </NavigationMenu.Positioner>
          </NavigationMenu.Portal>
        </NavigationMenu.Root>
      ),
    },
  ],
  'search-field': [{ parts: ['Clear'], props: { keepMounted: true } }],
  'currency-input': [{ parts: ['Symbol'], props: { currencyPlacement: 'outside' } }],
  editable: [
    { parts: ['EditTrigger'], props: { triggers: true } },
    {
      parts: ['CancelTrigger', 'Input', 'SubmitTrigger'],
      props: { triggers: true, defaultEditing: true },
    },
  ],
  clipboard: [{ parts: ['Label'], props: { label: true } }],
  'voice-recorder': [
    {
      parts: ['Audio'],
      props: {
        defaultValue: {
          file: new File(['voice'], 'voice.webm', { type: 'audio/webm' }),
          duration: 1,
          peaks: [0.5],
        },
      },
    },
    { parts: ['Error'], setup: noMediaRecorder },
  ],
  'qr-code': [{ parts: ['DownloadTrigger', 'Overlay'], props: { overlay: true, download: true } }],
  'meter-group': [{ parts: ['Label'], props: { label: true } }],
  'progress-group': [{ parts: ['Label'], props: { label: true } }],
  'angle-slider': [{ parts: ['Label'], props: { label: true } }],
  breadcrumb: [{ parts: ['Ellipsis'], props: { collapsed: true } }],
  'segment-group': [{ parts: ['Indicator'], props: { defaultValue: 'a' } }],
  timer: [
    { parts: ['Label'], props: { label: true } },
    { parts: ['Segment', 'SegmentLabel', 'Separator'], props: { segments: true } },
  ],
  carousel: [
    { parts: ['AutoplayControl', 'Tab', 'TabList'], props: { tabs: true, autoplay: true } },
  ],
  marquee: [{ parts: ['PlayControl'], props: { control: true } }],
  lightbox: [
    {
      parts: ['AutoplayControl', 'Caption', 'FullscreenButton'],
      tree: () => (
        <Lightbox.Root items={[{ src: '/a.jpg', alt: 'A', caption: 'Dunes' }]} defaultOpen>
          <Lightbox.Portal>
            <Lightbox.Popup>
              <Lightbox.AutoplayControl />
              <Lightbox.FullscreenButton />
              <Lightbox.Viewport>
                <Lightbox.Slide index={0}>
                  <Lightbox.Caption index={0}>Dunes</Lightbox.Caption>
                </Lightbox.Slide>
              </Lightbox.Viewport>
            </Lightbox.Popup>
          </Lightbox.Portal>
        </Lightbox.Root>
      ),
    },
  ],
  'availability-grid': [
    {
      parts: ['Caption'],
      tree: () => (
        <AvailabilityGrid.Root>
          <AvailabilityGrid.Grid>
            <AvailabilityGrid.Caption>Office hours</AvailabilityGrid.Caption>
          </AvailabilityGrid.Grid>
        </AvailabilityGrid.Root>
      ),
    },
  ],
  'calendar-heatmap': [
    {
      parts: ['Caption'],
      tree: () => (
        <CalendarHeatmap.Root start="2026-03-01" end="2026-03-07" today="2026-03-03">
          <CalendarHeatmap.Grid>
            <CalendarHeatmap.Caption>Activity</CalendarHeatmap.Caption>
          </CalendarHeatmap.Grid>
        </CalendarHeatmap.Root>
      ),
    },
  ],
  'tag-group': [{ parts: ['Empty'], props: { empty: true } }],
  'tags-input': [
    {
      parts: ['Clear', 'Tag', 'TagContent', 'TagRemove', 'TagText'],
      props: { defaultValue: ['a', 'b'], editable: true, clear: true },
    },
    {
      parts: ['TagEditInput'],
      props: { defaultValue: ['a', 'b'], editable: true },
      act: async ({ user }) => user.dblClick(slot('tags-input-tag-text')),
    },
  ],
  'color-picker': [
    {
      parts: ['Close', 'Popup', 'Portal', 'Positioner', 'Trigger'],
      props: { trigger: true, defaultOpen: true },
    },
  ],
  'file-upload': [
    {
      parts: ['Clear', 'Item', 'ItemName', 'ItemRemove', 'ItemSize', 'Trigger'],
      props: { trigger: true, clear: true, defaultValue: ['a.txt', 'b.txt'] },
    },
    {
      parts: ['ItemError'],
      tree: () => (
        <FileUpload.Root accept="image/png">
          <FileUpload.Dropzone>Drop files here</FileUpload.Dropzone>
          <FileUpload.List rejected>
            {(file: File) => (
              <FileUpload.Item file={file}>
                <FileUpload.ItemError />
              </FileUpload.Item>
            )}
          </FileUpload.List>
        </FileUpload.Root>
      ),
      act: async () => {
        const input = document.querySelector('input[type="file"]') as HTMLInputElement
        const files = [new File(['x'], 'notes.txt', { type: 'text/plain' })]
        try {
          const transfer = new DataTransfer()
          files.forEach((file) => transfer.items.add(file))
          input.files = transfer.files
        } catch {
          const list = Object.assign([...files], { item: (index: number) => files[index] ?? null })
          Object.defineProperty(input, 'files', { configurable: true, get: () => list })
        }
        await act(async () => {
          fireEvent.change(input)
        })
      },
    },
    {
      parts: ['ItemPreview'],
      setup: objectUrls,
      tree: () => (
        <FileUpload.Root defaultValue={[pngFile()]}>
          <FileUpload.List>
            {(file: File) => (
              <FileUpload.Item file={file} status="done">
                <FileUpload.ItemPreview />
              </FileUpload.Item>
            )}
          </FileUpload.List>
        </FileUpload.Root>
      ),
    },
  ],
  'date-field': [{ parts: ['Clear'], props: { clear: true } }],
  'date-time-field': [{ parts: ['Clear'], props: { clear: true } }],
  'time-field': [{ parts: ['Clear'], props: { clear: true } }],
  'duration-field': [{ parts: ['Clear'], props: { clear: true } }],
  'month-field': [{ parts: ['Clear'], props: { clear: true } }],
  'year-field': [{ parts: ['Clear'], props: { clear: true } }],
  'infinite-scroll': [
    { parts: ['Article'], props: { articles: true } },
    { parts: ['Loading'], props: { loading: true } },
    { parts: ['Error'], props: { error: true } },
  ],
  'emoji-picker': [
    { parts: ['Empty'], props: { search: 'qqqq' } },
    { parts: ['SearchClear'], props: { search: 'smile' } },
    { parts: ['Loading'], props: { data: () => new Promise(() => {}) } },
    {
      parts: ['Error'],
      props: { data: () => Promise.reject(new Error('offline')) },
      act: async () => {
        await act(async () => {
          await new Promise((resolve) => setTimeout(resolve, 0))
        })
      },
    },
  ],
  'time-picker': [
    {
      parts: ['ColumnLabel'],
      tree: () => (
        <TimePicker.Root locale="en-US" defaultValue="09:30" open>
          <TimePicker.Control aria-label="Time">
            <TimePicker.Input />
          </TimePicker.Control>
          <TimePicker.Portal>
            <TimePicker.Positioner>
              <TimePicker.Popup>
                <TimePicker.Columns>
                  <TimePicker.ColumnLabel type="hour" />
                  <TimePicker.Column type="hour" />
                </TimePicker.Columns>
              </TimePicker.Popup>
            </TimePicker.Positioner>
          </TimePicker.Portal>
        </TimePicker.Root>
      ),
    },
  ],
  'time-range-picker': [
    {
      parts: ['ColumnLabel'],
      tree: () => (
        <TimeRangePicker.Root locale="en-US" defaultValue={{ start: '09:00', end: '17:00' }} open>
          <TimeRangePicker.Control aria-label="Shift">
            <TimeRangePicker.Input type="start" />
            <TimeRangePicker.Input type="end" />
          </TimeRangePicker.Control>
          <TimeRangePicker.Portal>
            <TimeRangePicker.Positioner>
              <TimeRangePicker.Popup>
                <TimeRangePicker.Columns>
                  <TimeRangePicker.ColumnLabel type="hour" />
                  <TimeRangePicker.Column type="hour" />
                </TimeRangePicker.Columns>
              </TimeRangePicker.Popup>
            </TimeRangePicker.Positioner>
          </TimeRangePicker.Portal>
        </TimeRangePicker.Root>
      ),
    },
  ],
  'grid-list': [
    { parts: ['Empty'], props: { empty: true } },
    { parts: ['Group', 'GroupLabel'], props: { grouped: true } },
    { parts: ['ItemIndicator'], props: { selectable: true, defaultValue: 'a' } },
  ],
  'sortable-list': [
    { parts: ['Handle', 'Item', 'MoveButton'], props: { defaultValue: ['a', 'b'] } },
  ],
  tree: [
    {
      parts: ['Empty'],
      tree: () => (
        <Tree.Root aria-label="Files">
          <Tree.Empty>No files</Tree.Empty>
        </Tree.Root>
      ),
    },
    { parts: ['Group'], props: { expanded: true } },
    { parts: ['ItemIndicator'], props: { defaultValue: 'a' } },
  ],
  'json-tree-view': [{ parts: ['Key'], props: { keyed: true } }],
  scheduler: [
    { parts: ['MoreButton'], props: { view: 'month' } },
    {
      parts: ['Placeholder'],
      act: async ({ user }) => {
        await act(async () => {
          ;(
            document.querySelector(
              '[data-slot="scheduler-grid-body"] [data-slot="scheduler-slot"]',
            ) as HTMLElement
          ).focus()
        })
        await user.keyboard('{Shift>}{ArrowDown}{/Shift}')
      },
    },
    { parts: ['Agenda', 'AgendaDay', 'AgendaHeading'], props: { view: 'agenda' } },
    { parts: ['Empty'], props: { view: 'agenda', empty: true } },
  ],
  'data-table': [
    { parts: ['Caption'], props: { caption: true } },
    { parts: ['Empty'], props: { empty: true } },
    {
      parts: ['CheckboxIndicator', 'RowCheckbox', 'SelectAllCheckbox'],
      props: { checkboxes: true, selectable: true, multiple: true, selection: 'a' },
    },
  ],
  treegrid: [
    { parts: ['Caption'], props: { caption: true } },
    {
      parts: ['Empty', 'Footer'],
      tree: () => (
        <Treegrid.Root aria-label="Files" items={[]}>
          <Treegrid.Body>
            {() => null}
            <Treegrid.Empty>
              <Treegrid.Cell colSpan={1}>No files</Treegrid.Cell>
            </Treegrid.Empty>
          </Treegrid.Body>
          <Treegrid.Footer>
            <Treegrid.Row>
              <Treegrid.Cell>0</Treegrid.Cell>
            </Treegrid.Row>
          </Treegrid.Footer>
        </Treegrid.Root>
      ),
    },
    {
      parts: ['CheckboxIndicator', 'RowCheckbox', 'SelectAllCheckbox'],
      props: { checkboxes: true, selectable: true, multiple: true, selection: 'src' },
    },
  ],

  'scroll-area': [
    { parts: ['Scrollbar', 'Thumb'], props: { keepMounted: true, horizontal: true } },
    {
      parts: ['Corner'],
      browser: true,
      tree: () => (
        <ScrollArea.Root style={{ width: 100, height: 100 }}>
          <ScrollArea.Viewport style={{ width: 100, height: 100 }}>
            <ScrollArea.Content style={{ width: 500, height: 500 }}>Content</ScrollArea.Content>
          </ScrollArea.Viewport>
          <ScrollArea.Scrollbar orientation="vertical">
            <ScrollArea.Thumb />
          </ScrollArea.Scrollbar>
          <ScrollArea.Scrollbar orientation="horizontal">
            <ScrollArea.Thumb />
          </ScrollArea.Scrollbar>
          <ScrollArea.Corner />
        </ScrollArea.Root>
      ),
    },
  ],
  tour: [{ parts: ['Arrow', 'Spotlight'], browser: true }],
  'media-player': [
    {
      parts: ['Volume', 'VolumeControl', 'VolumeIndicator', 'VolumeThumb', 'VolumeTrack'],
      tree: () => (
        <MediaPlayer.Root aria-label="Trailer">
          <MediaPlayer.Media />
          <MediaPlayer.Volume>
            <MediaPlayer.VolumeControl>
              <MediaPlayer.VolumeTrack>
                <MediaPlayer.VolumeIndicator />
                <MediaPlayer.VolumeThumb />
              </MediaPlayer.VolumeTrack>
            </MediaPlayer.VolumeControl>
          </MediaPlayer.Volume>
        </MediaPlayer.Root>
      ),
    },
    {
      parts: ['Error'],
      browser: true,
      tree: () => (
        <MediaPlayer.Root aria-label="Trailer">
          <MediaPlayer.Media src="/missing-media.mp4" />
          <MediaPlayer.Error />
        </MediaPlayer.Root>
      ),
    },
  ],
  'image-cropper': [
    {
      parts: ['Area', 'Grid', 'Handle'],
      browser: true,
      tree: () => (
        <ImageCropper.Root>
          <ImageCropper.Viewport style={{ width: 400, height: 300 }}>
            <ImageCropper.Image src={pixel()} alt="" />
            <ImageCropper.Area>
              <ImageCropper.Grid />
              <ImageCropper.Handle position="top" />
            </ImageCropper.Area>
          </ImageCropper.Viewport>
        </ImageCropper.Root>
      ),
    },
  ],
  'number-field': [
    {
      parts: ['ScrubAreaCursor'],
      setup: pointerLock,
      act: async () => {
        await act(async () => {
          fireEvent.pointerDown(slot('number-field-scrub-area'), {
            button: 0,
            pointerType: 'mouse',
          })
        })
      },
    },
  ],
  menu: [
    {
      parts: ['Arrow', 'Backdrop', 'Clear', 'Empty', 'Input', 'List', 'Viewport'],
      act: async ({ user }) => {
        await user.type(slot('menu-input'), 'zzz')
      },
      tree: () => (
        <Menu.FilterProvider>
          <Menu.Root open>
            <Menu.Trigger>Actions</Menu.Trigger>
            <Menu.Portal>
              <Menu.Backdrop />
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Arrow />
                  <Menu.Input aria-label="Filter" />
                  <Menu.Clear />
                  <Menu.Viewport>
                    <Menu.List>
                      <Menu.Item>Copy</Menu.Item>
                    </Menu.List>
                  </Menu.Viewport>
                  <Menu.Empty>None</Menu.Empty>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ),
    },
  ],
}

export { builders }
