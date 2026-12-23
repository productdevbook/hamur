import { For, onSettled } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { Accordion } from '../../src/accordion'
import { AlertDialog } from '../../src/alert-dialog'
import { AngleSlider } from '../../src/angle-slider'
import { Autocomplete } from '../../src/autocomplete'
import { Avatar } from '../../src/avatar'
import { Breadcrumb } from '../../src/breadcrumb'
import { Sidebar } from '../../src/sidebar'
import { Lightbox } from '../../src/lightbox'
import { CalendarHeatmap } from '../../src/calendar-heatmap'
import { AvailabilityGrid } from '../../src/availability-grid'
import { Button } from '../../src/button'
import { Calendar } from '../../src/calendar'
import { Carousel } from '../../src/carousel'
import { Cascader } from '../../src/cascader'
import { Clipboard } from '../../src/clipboard'
import { Checkbox } from '../../src/checkbox'
import { CheckboxGroup } from '../../src/checkbox-group'
import { Collapsible } from '../../src/collapsible'
import { ColorPicker } from '../../src/color-picker'
import { ColorSwatch } from '../../src/color-swatch'
import { ColorSwatchPicker } from '../../src/color-swatch-picker'
import { Combobox } from '../../src/combobox'
import { Composite } from '../../src/composite'
import { CurrencyInput } from '../../src/currency-input'
import { ContextMenu } from '../../src/context-menu'
import { CSPProvider } from '../../src/csp-provider'
import { DataTable } from '../../src/data-table'
import { Treegrid } from '../../src/treegrid'
import { DateField } from '../../src/date-field'
import { DatePicker } from '../../src/date-picker'
import { DateRangePicker } from '../../src/date-range-picker'
import { DateTimeField } from '../../src/date-time-field'
import { Dialog } from '../../src/dialog'
import { DirectionProvider } from '../../src/direction-provider'
import { DurationField } from '../../src/duration-field'
import { Drawer } from '../../src/drawer'
import { Editable } from '../../src/editable'
import { Field } from '../../src/field'
import { Fieldset } from '../../src/fieldset'
import { FileUpload } from '../../src/file-upload'
import { FloatingPanel } from '../../src/floating-panel'
import { FocusTrap } from '../../src/focus-trap'
import { Form } from '../../src/form'
import { EmojiPicker } from '../../src/emoji-picker'
import { emojiFixture } from '../../../ui-core/test/emoji-picker-fixture'
import { GridList } from '../../src/grid-list'
import { ImageCropper } from '../../src/image-cropper'
import { InfiniteScroll } from '../../src/infinite-scroll'
import { OverflowList } from '../../src/overflow-list'
import { Input } from '../../src/input'
import { Marquee } from '../../src/marquee'
import { MaskedInput } from '../../src/masked-input'
import { MediaPlayer } from '../../src/media-player'
import { MentionInput } from '../../src/mention-input'
import { TokenField } from '../../src/token-field'
import { Menu } from '../../src/menu'
import { Menubar } from '../../src/menubar'
import { Meter } from '../../src/meter'
import { MeterGroup } from '../../src/meter-group'
import { MonthCalendar } from '../../src/month-calendar'
import { MonthField } from '../../src/month-field'
import { MonthPicker } from '../../src/month-picker'
import { TimePicker } from '../../src/time-picker'
import { TimeRangePicker } from '../../src/time-range-picker'
import { MonthRangeCalendar } from '../../src/month-range-calendar'
import { MonthRangePicker } from '../../src/month-range-picker'
import { NavigationMenu } from '../../src/navigation-menu'
import { NumberField } from '../../src/number-field'
import { OTPField } from '../../src/otp-field'
import { Pagination } from '../../src/pagination'
import { PasswordInput } from '../../src/password-input'
import { Popconfirm } from '../../src/popconfirm'
import { Citation } from '../../src/citation'
import { TruncatedText } from '../../src/truncated-text'
import { Popover } from '../../src/popover'
import { PreviewCard } from '../../src/preview-card'
import { Progress } from '../../src/progress'
import { ProgressGroup } from '../../src/progress-group'
import { QrCode } from '../../src/qr-code'
import { AgentAvatar } from '../../src/agent-avatar'
import { Scheduler } from '../../src/scheduler'
import { Listbox } from '../../src/listbox'
import { Radio } from '../../src/radio'
import { RadioGroup } from '../../src/radio-group'
import { Rating } from '../../src/rating'
import { RatingDisplay } from '../../src/rating-display'
import { RangeCalendar } from '../../src/range-calendar'
import { ScrollArea } from '../../src/scroll-area'
import { SearchField } from '../../src/search-field'
import { SegmentGroup } from '../../src/segment-group'
import { Select } from '../../src/select'
import { Separator } from '../../src/separator'
import { SkipNavLink } from '../../src/skip-nav-link'
import { Sticky } from '../../src/sticky'
import { SaveBar } from '../../src/save-bar'
import { Header } from '../../src/header'
import { LoadingOverlay } from '../../src/loading-overlay'
import { Repeater } from '../../src/repeater'
import { RollingNumber } from '../../src/rolling-number'
import { Stories } from '../../src/stories'
import { ZoomableView } from '../../src/zoomable-view'
import { TableOfContents } from '../../src/table-of-contents'
import { LiveAnnouncer } from '../../src/live-announcer'
import { registerHotkey } from '../../src/hotkeys'
import { Presence } from '../../src/presence'
import { VisuallyHidden } from '../../src/visually-hidden'
import { SignaturePad } from '../../src/signature-pad'
import { Slider } from '../../src/slider'
import { SortableList } from '../../src/sortable-list'
import { Splitter } from '../../src/splitter'
import { Spotlight } from '../../src/spotlight'
import { Stepper } from '../../src/stepper'
import { Switch } from '../../src/switch'
import { TagGroup } from '../../src/tag-group'
import { TagsInput } from '../../src/tags-input'
import { VoiceRecorder } from '../../src/voice-recorder'
import { TextareaAutosize } from '../../src/textarea-autosize'
import { PromptInput } from '../../src/prompt-input'
import { InlineCompletion } from '../../src/inline-completion'
import { MessageThread } from '../../src/message-thread'
import { ImageCompare } from '../../src/image-compare'
import { BottomNavigation } from '../../src/bottom-navigation'
import { AlphabetIndex } from '../../src/alphabet-index'
import { SearchHighlight } from '../../src/search-highlight'
import { PaymentCard } from '../../src/payment-card'
import { CameraCapture } from '../../src/camera-capture'
import { AnnouncementBanner } from '../../src/announcement-banner'
import { DrillDownMenu } from '../../src/drill-down-menu'
import { SectionNav } from '../../src/section-nav'
import { Log } from '../../src/log'
import { ReasoningDisclosure } from '../../src/reasoning-disclosure'
import { LinkCard } from '../../src/link-card'
import { WheelPicker } from '../../src/wheel-picker'
import { SwipeActions } from '../../src/swipe-actions'
import { ListDetail } from '../../src/list-detail'
import { PhoneInput } from '../../src/phone-input'
import { AnimatedImage } from '../../src/animated-image'
import { metadata as phoneMetadata } from '../../../ui-core/test/phone-input-fixture'
import { Tabs } from '../../src/tabs'
import { TimeField } from '../../src/time-field'
import { Timer } from '../../src/timer'
import { Toast } from '../../src/toast'
import { Toggle } from '../../src/toggle'
import { ToggleGroup } from '../../src/toggle-group'
import { Toolbar } from '../../src/toolbar'
import { Tooltip } from '../../src/tooltip'
import { Tour } from '../../src/tour'
import { TransferList } from '../../src/transfer-list'
import { JsonTreeView } from '../../src/json-tree-view'
import { Tree } from '../../src/tree'
import { TreeSelect } from '../../src/tree-select'
import { useMediaQuery } from '../../src/unstable-use-media-query'
import { createColorMode, useColorMode } from '../../src/color-mode'
import { useRender } from '../../src/use-render'
import { Virtualizer } from '../../src/virtualizer'
import { YearCalendar } from '../../src/year-calendar'
import { YearField } from '../../src/year-field'
import { YearPicker } from '../../src/year-picker'
import { YearRangeCalendar } from '../../src/year-range-calendar'
import { YearRangePicker } from '../../src/year-range-picker'
import { WeekCalendar } from '../../src/week-calendar'
import { WeekPicker } from '../../src/week-picker'

/**
 * A basic composition of every Solid part (BN-247), rendered on the server by the server copy of
 * this module (`?bnssr`) and hydrated with the client copy (`server-rendering.test.tsx`). The
 * popups also render open from the start (`open: true`).
 */
export interface Composition {
  /** The component directories (`src/<id>`) it renders. */
  covers: string[]
  render: (props: { open: boolean }) => JSX.Element
}

function WeekMonth() {
  return (
    <>
      <WeekCalendar.PrevButton />
      <WeekCalendar.Heading />
      <WeekCalendar.NextButton />
      <WeekCalendar.Grid>
        {(grid) => (
          <>
            <WeekCalendar.GridHeader>
              <WeekCalendar.GridRow>
                <WeekCalendar.WeekNumberHeaderCell>Wk</WeekCalendar.WeekNumberHeaderCell>
                <For each={grid.weekdays}>
                  {(weekday) => <WeekCalendar.HeaderCell weekday={weekday.index} />}
                </For>
              </WeekCalendar.GridRow>
            </WeekCalendar.GridHeader>
            <WeekCalendar.GridBody>
              <For each={grid.weeks}>
                {(entry) => (
                  <WeekCalendar.Row value={entry.week.start}>
                    <WeekCalendar.WeekNumber />
                    <For each={entry.days}>
                      {(day) => (
                        <WeekCalendar.Cell date={day.date}>
                          <WeekCalendar.Day />
                        </WeekCalendar.Cell>
                      )}
                    </For>
                  </WeekCalendar.Row>
                )}
              </For>
            </WeekCalendar.GridBody>
          </>
        )}
      </WeekCalendar.Grid>
    </>
  )
}

/** The parts of one month of a calendar, shared by Calendar and RangeCalendar. */
function CalendarMonth(props: {
  parts: Omit<typeof Calendar, 'Root' | 'getMonthOptions' | 'getYearOptions'>
}) {
  const C = props.parts
  return (
    <>
      <C.PrevButton />
      <C.Heading />
      <C.NextButton />
      <C.Grid>
        {(grid) => (
          <>
            <C.GridHeader>
              <C.GridRow>
                <For each={grid.weekdays}>
                  {(weekday) => <C.HeaderCell weekday={weekday.index} />}
                </For>
              </C.GridRow>
            </C.GridHeader>
            <C.GridBody>
              <For each={grid.weeks}>
                {(week) => (
                  <C.GridRow>
                    <For each={week}>
                      {(day) => (
                        <C.Cell date={day.date}>
                          <C.Day />
                        </C.Cell>
                      )}
                    </For>
                  </C.GridRow>
                )}
              </For>
            </C.GridBody>
          </>
        )}
      </C.Grid>
    </>
  )
}

/** The month and year grids of a month calendar, shared by every month root. */
function MonthCalendarParts(props: { parts: Omit<typeof MonthCalendar, 'Root'> }) {
  const C = props.parts
  return (
    <>
      <C.PrevButton />
      <C.Heading />
      <C.ViewTrigger />
      <C.NextButton />
      <C.MonthGrid>
        {(grid) => (
          <C.GridBody>
            <For each={grid.rows}>
              {(row) => (
                <C.GridRow>
                  <For each={row}>
                    {(entry) => (
                      <C.Cell month={entry.month}>
                        <C.Month />
                      </C.Cell>
                    )}
                  </For>
                </C.GridRow>
              )}
            </For>
          </C.GridBody>
        )}
      </C.MonthGrid>
      <YearCalendarParts parts={C} grid />
    </>
  )
}

/** The year grid of a calendar; with `grid` alone, without Previous, Heading and Next. */
function YearCalendarParts(props: {
  parts: Pick<
    typeof YearCalendar,
    'PrevButton' | 'Heading' | 'NextButton' | 'YearGrid' | 'GridBody' | 'GridRow' | 'Cell' | 'Year'
  >
  grid?: boolean
}) {
  const C = props.parts
  const grid = (
    <C.YearGrid>
      {(page) => (
        <C.GridBody>
          <For each={page.rows}>
            {(row) => (
              <C.GridRow>
                <For each={row}>
                  {(entry) => (
                    <C.Cell year={entry.year}>
                      <C.Year />
                    </C.Cell>
                  )}
                </For>
              </C.GridRow>
            )}
          </For>
        </C.GridBody>
      )}
    </C.YearGrid>
  )
  return props.grid ? (
    grid
  ) : (
    <>
      <C.PrevButton />
      <C.Heading />
      <C.NextButton />
      {grid}
    </>
  )
}

const fruits = ['Apple', 'Banana', 'Orange']
const tags = ['feature', 'fix', 'docs']
const fonts = [
  { value: 'sans', label: 'Sans-serif' },
  { value: 'serif', label: 'Serif' },
]

function MenuContent() {
  return (
    <Menu.Portal>
      <Menu.Positioner sideOffset={8}>
        <Menu.Popup>
          <Menu.Arrow />
          <Menu.Item>Add to library</Menu.Item>
          <Menu.Separator />
          <Menu.Group>
            <Menu.GroupLabel>Sort</Menu.GroupLabel>
            <Menu.RadioGroup defaultValue="date">
              <Menu.RadioItem value="date">
                <Menu.RadioItemIndicator />
                Date
              </Menu.RadioItem>
              <Menu.RadioItem value="name">
                <Menu.RadioItemIndicator />
                Name
              </Menu.RadioItem>
            </Menu.RadioGroup>
          </Menu.Group>
          <Menu.CheckboxItem defaultChecked>
            <Menu.CheckboxItemIndicator />
            Shuffle
          </Menu.CheckboxItem>
          <Menu.SubmenuRoot>
            <Menu.SubmenuTrigger>Add to playlist</Menu.SubmenuTrigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Item>Get Up!</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.SubmenuRoot>
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  )
}

function ToastList() {
  const manager = Toast.useToastManager()
  return (
    <For each={manager.toasts} keyed={(toast) => toast.id}>
      {(toast) => (
        <Toast.Root toast={toast()}>
          <Toast.Content>
            <Toast.Title />
            <Toast.Description />
            <Toast.Close aria-label="Close">x</Toast.Close>
          </Toast.Content>
        </Toast.Root>
      )}
    </For>
  )
}

function MediaQuery() {
  const wide = useMediaQuery('(min-width: 600px)')
  return <span>{String(wide())}</span>
}

const colorMode = createColorMode({ storageKey: null, darkClass: null })

function ColorModeText() {
  const { preference, mode } = useColorMode(colorMode, { serverPreference: 'dark' })
  return <span>{`${preference()} ${mode()}`}</span>
}

function Rendered() {
  return useRender({ defaultTagName: 'section', props: { class: 'box' }, children: 'Rendered' })
}

/** A Scheduler row's time on the hour's first row only (a call: a ternary prop compiles to a memo). */
const SCHEDULER_EVENT = {
  id: 'standup',
  title: 'Standup',
  start: '2026-11-10T09:30',
  end: '2026-11-10T10:00',
} as const

function hourTime(row: { time: string; hourStart: boolean }) {
  return row.hourStart ? row.time : undefined
}

export const compositions: Record<string, Composition> = {
  Accordion: {
    covers: ['accordion'],
    render: () => (
      <Accordion.Root defaultValue={['one']}>
        <Accordion.Item value="one">
          <Accordion.Header>
            <Accordion.Trigger>One</Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel>Panel one</Accordion.Panel>
        </Accordion.Item>
        <Accordion.Item value="two">
          <Accordion.Header>
            <Accordion.Trigger>Two</Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel keepMounted>Panel two</Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>
    ),
  },
  AlertDialog: {
    covers: ['alert-dialog'],
    render: (props) => (
      <AlertDialog.Root defaultOpen={props.open}>
        <AlertDialog.Trigger>Delete</AlertDialog.Trigger>
        <AlertDialog.Portal>
          <AlertDialog.Backdrop />
          <AlertDialog.Popup>
            <AlertDialog.Title>Delete the file?</AlertDialog.Title>
            <AlertDialog.Description>This cannot be undone.</AlertDialog.Description>
            <AlertDialog.Close>Cancel</AlertDialog.Close>
          </AlertDialog.Popup>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    ),
  },
  AngleSlider: {
    covers: ['angle-slider'],
    render: () => (
      <AngleSlider.Root defaultValue={90} step={15} name="angle">
        <AngleSlider.Label>Rotation</AngleSlider.Label>
        <AngleSlider.Control>
          <AngleSlider.Indicator />
          <AngleSlider.Marker value={0} />
          <AngleSlider.Marker value={180} />
          <AngleSlider.Thumb />
        </AngleSlider.Control>
        <AngleSlider.Value />
      </AngleSlider.Root>
    ),
  },
  Autocomplete: {
    covers: ['autocomplete'],
    render: (props) => (
      <Autocomplete.Root defaultOpen={props.open} items={tags}>
        <Autocomplete.Input placeholder="Search tags" />
        <Autocomplete.Portal>
          <Autocomplete.Positioner sideOffset={4}>
            <Autocomplete.Popup>
              <Autocomplete.Empty>No tags found.</Autocomplete.Empty>
              <Autocomplete.List>
                <Autocomplete.Collection>
                  {(tag: string) => <Autocomplete.Item value={tag}>{tag}</Autocomplete.Item>}
                </Autocomplete.Collection>
              </Autocomplete.List>
            </Autocomplete.Popup>
          </Autocomplete.Positioner>
        </Autocomplete.Portal>
      </Autocomplete.Root>
    ),
  },
  Avatar: {
    covers: ['avatar'],
    render: () => (
      <Avatar.Root>
        <Avatar.Image src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" alt="" />
        <Avatar.Fallback>LT</Avatar.Fallback>
      </Avatar.Root>
    ),
  },
  Breadcrumb: {
    covers: ['breadcrumb'],
    render: () => (
      <Breadcrumb.Root>
        <Breadcrumb.List>
          <Breadcrumb.Collection
            items={['Home', 'Docs', 'Components', 'Navigation', 'Breadcrumb']}
            maxItems={3}
          >
            {(entry) => (
              <>
                {entry.type === 'item' && entry.first ? null : <Breadcrumb.Separator />}
                <Breadcrumb.Item>
                  {entry.type === 'ellipsis' ? (
                    <button type="button" aria-label={entry.label}>
                      <Breadcrumb.Ellipsis />
                    </button>
                  ) : entry.last ? (
                    <Breadcrumb.Page>{entry.item}</Breadcrumb.Page>
                  ) : (
                    <Breadcrumb.Link href={`/${entry.index}`}>{entry.item}</Breadcrumb.Link>
                  )}
                </Breadcrumb.Item>
              </>
            )}
          </Breadcrumb.Collection>
        </Breadcrumb.List>
      </Breadcrumb.Root>
    ),
  },
  Button: {
    covers: ['button'],
    render: () => (
      <>
        <Button>Submit</Button>
        <Button disabled focusableWhenDisabled>
          Disabled
        </Button>
      </>
    ),
  },
  Checkbox: {
    covers: ['checkbox'],
    render: () => (
      <label>
        <Checkbox.Root defaultChecked name="terms">
          <Checkbox.Indicator />
        </Checkbox.Root>
        Accept
      </label>
    ),
  },
  CheckboxGroup: {
    covers: ['checkbox-group'],
    render: () => (
      <CheckboxGroup defaultValue={['red']} allValues={['red', 'green']}>
        <Checkbox.Root parent>
          <Checkbox.Indicator />
        </Checkbox.Root>
        <Checkbox.Root value="red">
          <Checkbox.Indicator />
        </Checkbox.Root>
        <Checkbox.Root value="green">
          <Checkbox.Indicator />
        </Checkbox.Root>
      </CheckboxGroup>
    ),
  },
  Collapsible: {
    covers: ['collapsible'],
    render: () => (
      <Collapsible.Root defaultOpen>
        <Collapsible.Trigger>Recovery keys</Collapsible.Trigger>
        <Collapsible.Panel>alien-bean-pasta</Collapsible.Panel>
      </Collapsible.Root>
    ),
  },
  Composite: {
    covers: ['composite'],
    render: () => (
      <Composite.Root role="toolbar" aria-label="Formatting" defaultHighlightedIndex={1}>
        <Composite.Item>Bold</Composite.Item>
        <Composite.Item>Italic</Composite.Item>
        <Composite.Item disabled>Underline</Composite.Item>
        <Composite.Item disabled focusableWhenDisabled={false}>
          Strike
        </Composite.Item>
      </Composite.Root>
    ),
  },
  Combobox: {
    covers: ['combobox'],
    render: (props) => (
      <Combobox.Root defaultOpen={props.open} items={fruits}>
        <Combobox.InputGroup>
          <Combobox.Input aria-label="Fruit" placeholder="e.g. Apple" />
          <Combobox.Clear />
          <Combobox.Trigger />
        </Combobox.InputGroup>
        <Combobox.Portal>
          <Combobox.Positioner sideOffset={4}>
            <Combobox.Popup>
              <Combobox.Empty>No fruits found.</Combobox.Empty>
              <Combobox.List>
                <Combobox.Collection>
                  {(item: string) => (
                    <Combobox.Item value={item}>
                      <Combobox.ItemIndicator />
                      {item}
                    </Combobox.Item>
                  )}
                </Combobox.Collection>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ),
  },
  ContextMenu: {
    covers: ['context-menu'],
    render: () => (
      <ContextMenu.Root>
        <ContextMenu.Trigger>Right click here</ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              <ContextMenu.Item>Add to library</ContextMenu.Item>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    ),
  },
  CSPProvider: {
    covers: ['csp-provider', 'scroll-area'],
    render: () => (
      <CSPProvider nonce={'abc"123'}>
        <ScrollArea.Root>
          <ScrollArea.Viewport>
            <ScrollArea.Content>Content</ScrollArea.Content>
          </ScrollArea.Viewport>
        </ScrollArea.Root>
      </CSPProvider>
    ),
  },
  Dialog: {
    covers: ['dialog'],
    render: (props) => (
      <Dialog.Root defaultOpen={props.open}>
        <Dialog.Trigger>Open dialog</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Backdrop />
          <Dialog.Viewport>
            <Dialog.Popup>
              <Dialog.Title>Notifications</Dialog.Title>
              <Dialog.Description>You are all caught up.</Dialog.Description>
              <Dialog.Close>Close</Dialog.Close>
            </Dialog.Popup>
          </Dialog.Viewport>
        </Dialog.Portal>
      </Dialog.Root>
    ),
  },
  FloatingPanel: {
    covers: ['floating-panel'],
    render: (props) => (
      <FloatingPanel.Root
        defaultOpen={props.open}
        defaultPosition={{ x: 40, y: 80 }}
        defaultSize={{ width: 240, height: 180 }}
      >
        <FloatingPanel.Trigger>Open inspector</FloatingPanel.Trigger>
        <FloatingPanel.Portal>
          <FloatingPanel.Popup>
            <FloatingPanel.DragHandle>
              <FloatingPanel.Title>Inspector</FloatingPanel.Title>
              <FloatingPanel.Minimize>
                <span aria-hidden="true">_</span>
              </FloatingPanel.Minimize>
              <FloatingPanel.Maximize>Maximize</FloatingPanel.Maximize>
              <FloatingPanel.Close aria-label="Close inspector">×</FloatingPanel.Close>
            </FloatingPanel.DragHandle>
            <FloatingPanel.Body>
              <FloatingPanel.Description>Arrow keys move the panel.</FloatingPanel.Description>
            </FloatingPanel.Body>
            <FloatingPanel.ResizeHandle position="bottom-right" />
          </FloatingPanel.Popup>
        </FloatingPanel.Portal>
      </FloatingPanel.Root>
    ),
  },
  DialogDetached: {
    covers: ['dialog'],
    render: (props) => {
      const handle = Dialog.createHandle()
      return (
        <>
          <Dialog.Trigger handle={handle}>Open dialog</Dialog.Trigger>
          <Dialog.Root handle={handle} defaultOpen={props.open}>
            <Dialog.Portal>
              <Dialog.Popup>
                <Dialog.Title>Detached</Dialog.Title>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </>
      )
    },
  },
  DirectionProvider: {
    covers: ['direction-provider', 'toolbar'],
    render: () => (
      <DirectionProvider direction="rtl">
        <Toolbar.Root>
          <Toolbar.Button>One</Toolbar.Button>
          <Toolbar.Button>Two</Toolbar.Button>
        </Toolbar.Root>
      </DirectionProvider>
    ),
  },
  Drawer: {
    covers: ['drawer'],
    render: (props) => (
      <Drawer.Provider>
        <Drawer.IndentBackground />
        <Drawer.Indent>
          <Drawer.Root defaultOpen={props.open}>
            <Drawer.Trigger>Open drawer</Drawer.Trigger>
            <Drawer.SwipeArea />
            <Drawer.Portal>
              <Drawer.Backdrop />
              <Drawer.Viewport>
                <Drawer.Popup>
                  <Drawer.Title>Title</Drawer.Title>
                  <Drawer.Description>Description</Drawer.Description>
                  <Drawer.Content>Content</Drawer.Content>
                  <Drawer.Close>Close</Drawer.Close>
                </Drawer.Popup>
              </Drawer.Viewport>
            </Drawer.Portal>
          </Drawer.Root>
        </Drawer.Indent>
      </Drawer.Provider>
    ),
  },
  Field: {
    covers: ['field'],
    render: () => (
      <Field.Root name="email">
        <Field.Label>Email</Field.Label>
        <Field.Control type="email" required placeholder="you@example.com" />
        <Field.Description>We never share it.</Field.Description>
        <Field.Error match="valueMissing">Required</Field.Error>
        <Field.Validity>{(state) => <span>{String(state.validity.valid)}</span>}</Field.Validity>
      </Field.Root>
    ),
  },
  Fieldset: {
    covers: ['fieldset'],
    render: () => (
      <Fieldset.Root>
        <Fieldset.Legend>Billing</Fieldset.Legend>
        <Field.Root>
          <Field.Label>Company</Field.Label>
          <Field.Control />
        </Field.Root>
      </Fieldset.Root>
    ),
  },
  Form: {
    covers: ['form', 'switch'],
    render: () => (
      <Form errors={{ email: 'Taken' }}>
        <Field.Root name="email">
          <Field.Label>Email</Field.Label>
          <Field.Control defaultValue="me@example.com" />
          <Field.Error />
        </Field.Root>
        <Field.Root name="news">
          <Field.Label>Newsletter</Field.Label>
          <Switch.Root defaultChecked>
            <Switch.Thumb />
          </Switch.Root>
        </Field.Root>
        <button type="submit">Submit</button>
      </Form>
    ),
  },
  Input: {
    covers: ['input'],
    render: () => <Input placeholder="Name" defaultValue="Ada" />,
  },
  Menu: {
    covers: ['menu'],
    render: (props) => (
      <Menu.Root defaultOpen={props.open}>
        <Menu.Trigger>Song</Menu.Trigger>
        <MenuContent />
      </Menu.Root>
    ),
  },
  Menubar: {
    covers: ['menubar'],
    render: () => (
      <Menubar>
        <Menu.Root>
          <Menu.Trigger>File</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>New</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
        <Menu.Root>
          <Menu.Trigger>Edit</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>Undo</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menubar>
    ),
  },
  Meter: {
    covers: ['meter'],
    render: () => (
      <Meter.Root value={24}>
        <Meter.Label>Storage</Meter.Label>
        <Meter.Value />
        <Meter.Track>
          <Meter.Indicator />
        </Meter.Track>
      </Meter.Root>
    ),
  },
  MeterGroup: {
    covers: ['meter-group'],
    render: () => (
      <MeterGroup.Root value={[20, 40, 10]} max={256}>
        <MeterGroup.Label>Storage</MeterGroup.Label>
        <MeterGroup.Value />
        <MeterGroup.Track>
          <MeterGroup.Indicator index={0} />
          <MeterGroup.Indicator index={1} />
          <MeterGroup.Indicator index={2} />
        </MeterGroup.Track>
        <MeterGroup.Item index={0}>
          <MeterGroup.ItemLabel>Apps</MeterGroup.ItemLabel>
          <MeterGroup.ItemValue />
        </MeterGroup.Item>
        <MeterGroup.Item index={1}>
          <MeterGroup.ItemLabel>Photos</MeterGroup.ItemLabel>
          <MeterGroup.ItemValue />
        </MeterGroup.Item>
        <MeterGroup.Item index={2}>
          <MeterGroup.ItemLabel>System</MeterGroup.ItemLabel>
          <MeterGroup.ItemValue />
        </MeterGroup.Item>
      </MeterGroup.Root>
    ),
  },
  NavigationMenu: {
    covers: ['navigation-menu'],
    render: (props) => (
      <NavigationMenu.Root defaultValue={props.open ? 'overview' : null}>
        <NavigationMenu.List>
          <NavigationMenu.Item value="overview">
            <NavigationMenu.Trigger>
              Overview
              <NavigationMenu.Icon />
            </NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <NavigationMenu.Link href="#quick-start">Quick Start</NavigationMenu.Link>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
          <NavigationMenu.Item>
            <NavigationMenu.Link href="#github">GitHub</NavigationMenu.Link>
          </NavigationMenu.Item>
        </NavigationMenu.List>
        <NavigationMenu.Portal>
          <NavigationMenu.Positioner sideOffset={10}>
            <NavigationMenu.Popup>
              <NavigationMenu.Arrow />
              <NavigationMenu.Viewport />
            </NavigationMenu.Popup>
          </NavigationMenu.Positioner>
        </NavigationMenu.Portal>
      </NavigationMenu.Root>
    ),
  },
  NumberField: {
    covers: ['number-field'],
    render: () => (
      <NumberField.Root defaultValue={100} name="amount">
        <NumberField.ScrubArea>
          <span>Amount</span>
          <NumberField.ScrubAreaCursor />
        </NumberField.ScrubArea>
        <NumberField.Group>
          <NumberField.Decrement>-</NumberField.Decrement>
          <NumberField.Input />
          <NumberField.Increment>+</NumberField.Increment>
        </NumberField.Group>
      </NumberField.Root>
    ),
  },
  OTPField: {
    covers: ['otp-field'],
    render: () => (
      <OTPField.Root length={4} name="code" defaultValue="12">
        <OTPField.Input />
        <OTPField.Input />
        <OTPField.Separator />
        <OTPField.Input />
        <OTPField.Input />
      </OTPField.Root>
    ),
  },
  PasswordInput: {
    covers: ['password-input'],
    render: () => (
      <Field.Root name="password">
        <Field.Label>Password</Field.Label>
        <PasswordInput.Root>
          <PasswordInput.Input required minlength={8} />
          <PasswordInput.Toggle>
            <PasswordInput.Indicator />
          </PasswordInput.Toggle>
        </PasswordInput.Root>
        <Field.Description>At least 8 characters.</Field.Description>
      </Field.Root>
    ),
  },
  SearchField: {
    covers: ['search-field'],
    render: () => (
      <Field.Root name="query">
        <Field.Label>Search</Field.Label>
        <SearchField.Root defaultValue="cats">
          <SearchField.Icon />
          <SearchField.Input id="query" placeholder="Search" />
          <SearchField.Clear>x</SearchField.Clear>
        </SearchField.Root>
        <Field.Description>Press Enter to search.</Field.Description>
      </Field.Root>
    ),
  },
  ImageCropper: {
    covers: ['image-cropper'],
    render: () => (
      <Field.Root name="avatar">
        <Field.Label>Avatar</Field.Label>
        <ImageCropper.Root defaultValue={{ x: 10, y: 20, width: 300, height: 200 }}>
          <ImageCropper.Viewport>
            <ImageCropper.Image
              alt="A photo"
              src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="
            />
            <ImageCropper.Area>
              <ImageCropper.Grid />
              <ImageCropper.Handle position="top" />
              <ImageCropper.Handle position="bottom-right" />
            </ImageCropper.Area>
          </ImageCropper.Viewport>
          <ImageCropper.Status />
        </ImageCropper.Root>
        <Field.Description>Drag the crop to choose the avatar.</Field.Description>
      </Field.Root>
    ),
  },
  SignaturePad: {
    covers: ['signature-pad'],
    render: () => (
      <Field.Root name="signature">
        <Field.Label>Signature</Field.Label>
        <SignaturePad.Root
          required
          defaultValue={[
            {
              pointerType: 'mouse',
              points: [
                { x: 20, y: 30, pressure: 0.5 },
                { x: 60, y: 40, pressure: 0.5 },
              ],
            },
          ]}
        >
          <SignaturePad.Control>
            <SignaturePad.Guide />
            <SignaturePad.Strokes />
          </SignaturePad.Control>
          <SignaturePad.Clear />
          <SignaturePad.Undo />
          <SignaturePad.Redo />
        </SignaturePad.Root>
        <Field.Description>Sign with your mouse, finger or a pen.</Field.Description>
      </Field.Root>
    ),
  },
  FocusTrap: {
    covers: ['focus-trap'],
    render: () => (
      <FocusTrap role="group" aria-label="Edit name" modal={false}>
        <input aria-label="Name" />
        <button type="button">Save</button>
        <button type="button">Close</button>
      </FocusTrap>
    ),
  },
  Popover: {
    covers: ['popover'],
    render: (props) => (
      <Popover.Root defaultOpen={props.open}>
        <Popover.Trigger>Open popover</Popover.Trigger>
        <Popover.Portal>
          <Popover.Backdrop />
          <Popover.Positioner sideOffset={8}>
            <Popover.Popup>
              <Popover.Arrow />
              <Popover.Title>Notifications</Popover.Title>
              <Popover.Description>You are all caught up.</Popover.Description>
              <Popover.Close>Close</Popover.Close>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ),
  },
  Citation: {
    covers: ['citation'],
    render: (props) => (
      <Citation.Root
        sources={[
          { id: 'alpha', title: 'Alpha report' },
          { id: 'beta', title: 'Beta survey' },
        ]}
        references={['alpha', ['alpha', 'beta'], 'beta']}
        defaultOpen={props.open}
      >
        <Citation.Trigger sources="alpha" />
        <Citation.Trigger sources={['alpha', 'beta']} />
        <Citation.NoteRef source="beta" />
        <Citation.Portal>
          <Citation.Positioner sideOffset={8}>
            <Citation.Popup>
              <Citation.Title />
              <Citation.Page source="alpha">Alpha report</Citation.Page>
              <Citation.ListLink />
            </Citation.Popup>
          </Citation.Positioner>
        </Citation.Portal>
        <Citation.List>
          <Citation.ListItem source="alpha">
            Alpha report <Citation.BackLink />
          </Citation.ListItem>
          <Citation.ListItem source="beta">
            Beta survey <Citation.BackLink />
          </Citation.ListItem>
        </Citation.List>
      </Citation.Root>
    ),
  },
  Popconfirm: {
    covers: ['popconfirm'],
    render: (props) => (
      <Popconfirm.Root defaultOpen={props.open} onConfirm={() => {}}>
        <Popconfirm.Trigger>Delete</Popconfirm.Trigger>
        <Popconfirm.Portal>
          <Popconfirm.Positioner sideOffset={8}>
            <Popconfirm.Popup>
              <Popconfirm.Arrow />
              <Popconfirm.Title>Delete this item?</Popconfirm.Title>
              <Popconfirm.Description>This cannot be undone.</Popconfirm.Description>
              <Popconfirm.Cancel>Cancel</Popconfirm.Cancel>
              <Popconfirm.Confirm>Delete</Popconfirm.Confirm>
            </Popconfirm.Popup>
          </Popconfirm.Positioner>
        </Popconfirm.Portal>
      </Popconfirm.Root>
    ),
  },
  TruncatedText: {
    covers: ['truncated-text'],
    render: (props) => (
      <TruncatedText.Root truncate="middle" defaultOpen={props.open}>
        <TruncatedText.Text>packages/app/src/components/Navigation.tsx</TruncatedText.Text>
        <TruncatedText.Portal>
          <TruncatedText.Positioner sideOffset={8}>
            <TruncatedText.Popup>
              <TruncatedText.Arrow />
            </TruncatedText.Popup>
          </TruncatedText.Positioner>
        </TruncatedText.Portal>
      </TruncatedText.Root>
    ),
  },
  Spotlight: {
    covers: ['spotlight'],
    render: (props) => (
      <Spotlight.Root items={['a', 'b', 'c']} hotkey="Mod+K" defaultOpen={props.open}>
        <Spotlight.Trigger>Open</Spotlight.Trigger>
        <Spotlight.Portal>
          <Spotlight.Backdrop />
          <Spotlight.Popup>
            <Spotlight.Title>Commands</Spotlight.Title>
            <Spotlight.Input aria-label="Search commands" />
            <Spotlight.Empty>None</Spotlight.Empty>
            <Spotlight.Status>Results</Spotlight.Status>
            <Spotlight.List>
              {(value: string) => <Spotlight.Item value={value}>{value}</Spotlight.Item>}
            </Spotlight.List>
            <Spotlight.Close>Close</Spotlight.Close>
          </Spotlight.Popup>
        </Spotlight.Portal>
      </Spotlight.Root>
    ),
  },
  Tour: {
    covers: ['tour'],
    render: (props) => (
      <Tour.Root
        defaultOpen={props.open}
        steps={[
          { id: 'welcome', data: { title: 'Welcome', body: 'A short tour.' } },
          { id: 'search', target: '#search', data: { title: 'Search', body: 'Find anything.' } },
        ]}
      >
        {(tour) => (
          <>
            <Tour.Trigger>Start tour</Tour.Trigger>
            <Tour.Portal>
              <Tour.Backdrop />
              <Tour.Spotlight />
              <Tour.Positioner>
                <Tour.Popup>
                  <Tour.Arrow />
                  <Tour.Title>
                    {(tour.step?.data as { title: string } | undefined)?.title}
                  </Tour.Title>
                  <Tour.Description>
                    {(tour.step?.data as { body: string } | undefined)?.body}
                  </Tour.Description>
                  <Tour.Progress />
                  <Tour.Previous />
                  <Tour.Next />
                  <Tour.Skip />
                  <Tour.Close />
                </Tour.Popup>
              </Tour.Positioner>
            </Tour.Portal>
          </>
        )}
      </Tour.Root>
    ),
  },
  PreviewCard: {
    covers: ['preview-card'],
    render: (props) => (
      <PreviewCard.Root defaultOpen={props.open}>
        <PreviewCard.Trigger href="#card">Link</PreviewCard.Trigger>
        <PreviewCard.Portal>
          <PreviewCard.Positioner sideOffset={8}>
            <PreviewCard.Popup>
              <PreviewCard.Arrow />
              A preview of the page.
            </PreviewCard.Popup>
          </PreviewCard.Positioner>
        </PreviewCard.Portal>
      </PreviewCard.Root>
    ),
  },
  Progress: {
    covers: ['progress'],
    render: () => (
      <Progress.Root value={20}>
        <Progress.Label>Export data</Progress.Label>
        <Progress.Value />
        <Progress.Track>
          <Progress.Indicator />
        </Progress.Track>
      </Progress.Root>
    ),
  },
  ProgressGroup: {
    covers: ['progress-group'],
    render: () => (
      <ProgressGroup.Root value={[80, 5]}>
        <ProgressGroup.Label>Tasks</ProgressGroup.Label>
        <ProgressGroup.Value />
        <ProgressGroup.Track>
          <ProgressGroup.Indicator index={0} />
          <ProgressGroup.Indicator index={1} />
        </ProgressGroup.Track>
        <ProgressGroup.Item index={0}>
          <ProgressGroup.ItemLabel>Done</ProgressGroup.ItemLabel>
          <ProgressGroup.ItemValue />
        </ProgressGroup.Item>
        <ProgressGroup.Item index={1}>
          <ProgressGroup.ItemLabel>Failed</ProgressGroup.ItemLabel>
          <ProgressGroup.ItemValue />
        </ProgressGroup.Item>
      </ProgressGroup.Root>
    ),
  },
  QrCode: {
    covers: ['qr-code'],
    render: () => (
      <QrCode.Root value="https://example.com/r/42" errorCorrection="Q">
        <QrCode.Frame>
          <QrCode.Pattern />
        </QrCode.Frame>
        <QrCode.Overlay>
          <svg viewBox="0 0 10 10" />
        </QrCode.Overlay>
        <QrCode.DownloadTrigger>
          Download
          <span aria-hidden="true">↓</span>
        </QrCode.DownloadTrigger>
      </QrCode.Root>
    ),
  },
  AgentAvatar: {
    covers: ['agent-avatar'],
    render: () => (
      <AgentAvatar.Root state="thinking" name="Researcher">
        <AgentAvatar.Face />
      </AgentAvatar.Root>
    ),
  },
  Radio: {
    covers: ['radio', 'radio-group'],
    render: () => (
      <RadioGroup defaultValue="fuji" name="apple">
        <label>
          <Radio.Root value="fuji">
            <Radio.Indicator />
          </Radio.Root>
          Fuji
        </label>
        <label>
          <Radio.Root value="gala">
            <Radio.Indicator />
          </Radio.Root>
          Gala
        </label>
      </RadioGroup>
    ),
  },
  ScrollArea: {
    covers: ['scroll-area'],
    render: () => (
      <ScrollArea.Root>
        <ScrollArea.Viewport>
          <ScrollArea.Content>
            <p>Vernacular architecture is building done outside any academic tradition.</p>
          </ScrollArea.Content>
        </ScrollArea.Viewport>
        <ScrollArea.Scrollbar>
          <ScrollArea.Thumb />
        </ScrollArea.Scrollbar>
        <ScrollArea.Scrollbar orientation="horizontal">
          <ScrollArea.Thumb />
        </ScrollArea.Scrollbar>
        <ScrollArea.Corner />
      </ScrollArea.Root>
    ),
  },
  Select: {
    covers: ['select'],
    render: (props) => (
      <Select.Root defaultOpen={props.open} defaultValue="sans" items={fonts}>
        <Select.Label>Font</Select.Label>
        <Select.Trigger>
          <Select.Value />
          <Select.Icon />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner sideOffset={8}>
            <Select.ScrollUpArrow />
            <Select.Popup>
              <Select.List>
                <For each={fonts}>
                  {(font) => (
                    <Select.Item value={font.value}>
                      <Select.ItemIndicator />
                      <Select.ItemText>{font.label}</Select.ItemText>
                    </Select.Item>
                  )}
                </For>
              </Select.List>
            </Select.Popup>
            <Select.ScrollDownArrow />
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ),
  },
  Separator: {
    covers: ['separator'],
    render: () => (
      <>
        <Separator />
        <Separator orientation="vertical" />
      </>
    ),
  },
  Slider: {
    covers: ['slider'],
    render: () => (
      <Slider.Root defaultValue={[25, 45]} name="range">
        <Slider.Label>Range</Slider.Label>
        <Slider.Value />
        <Slider.Control>
          <Slider.Track>
            <Slider.Indicator />
            <Slider.Thumb index={0} />
            <Slider.Thumb index={1} />
          </Slider.Track>
        </Slider.Control>
      </Slider.Root>
    ),
  },
  Splitter: {
    covers: ['splitter'],
    render: () => (
      <Splitter.Root defaultValue={{ nav: 25 }}>
        <Splitter.Panel value="nav" aria-label="Navigation" minSize={15} collapsible />
        <Splitter.Separator />
        <Splitter.Panel value="main" aria-label="Main" minSize="200px" />
        <Splitter.Separator primaryPanel="after" />
        <Splitter.Panel value="aside" aria-label="Details" defaultSize={20} />
      </Splitter.Root>
    ),
  },
  Switch: {
    covers: ['switch'],
    render: () => (
      <label>
        <Switch.Root defaultChecked name="notifications">
          <Switch.Thumb />
        </Switch.Root>
        Notifications
      </label>
    ),
  },
  Tabs: {
    covers: ['tabs'],
    render: () => (
      <Tabs.Root defaultValue="overview">
        <Tabs.List>
          <Tabs.Tab value="overview">Overview</Tabs.Tab>
          <Tabs.Tab value="projects">Projects</Tabs.Tab>
          <Tabs.Indicator />
        </Tabs.List>
        <Tabs.Panel value="overview">Overview panel</Tabs.Panel>
        <Tabs.Panel value="projects" keepMounted>
          Projects panel
        </Tabs.Panel>
      </Tabs.Root>
    ),
  },
  Toast: {
    covers: ['toast'],
    render: () => {
      const manager = Toast.createToastManager()
      manager.add({ id: 'saved', title: 'Saved', description: 'Your changes are saved.' })
      return (
        <Toast.Provider toastManager={manager}>
          <Toast.Portal>
            <Toast.Viewport>
              <ToastList />
            </Toast.Viewport>
          </Toast.Portal>
          <Toast.Viewport>
            <ToastList />
          </Toast.Viewport>
        </Toast.Provider>
      )
    },
  },
  Calendar: {
    covers: ['calendar'],
    render: () => (
      <Calendar.Root aria-label="Date" name="date" today="2026-11-07" defaultValue="2026-11-12">
        <CalendarMonth parts={Calendar} />
      </Calendar.Root>
    ),
  },
  RangeCalendar: {
    covers: ['range-calendar'],
    render: () => (
      <RangeCalendar.Root
        aria-label="Stay"
        name="stay"
        today="2026-11-07"
        defaultValue={{ start: '2026-11-10', end: '2026-11-14' }}
      >
        <CalendarMonth parts={RangeCalendar} />
      </RangeCalendar.Root>
    ),
  },
  MonthCalendar: {
    covers: ['month-calendar'],
    render: () => (
      <MonthCalendar.Root aria-label="Month" name="month" today="2026-11-07" defaultValue="2026-11">
        <MonthCalendarParts parts={MonthCalendar} />
      </MonthCalendar.Root>
    ),
  },
  MonthRangeCalendar: {
    covers: ['month-range-calendar'],
    render: () => (
      <MonthRangeCalendar.Root
        aria-label="Months"
        name="months"
        today="2026-11-07"
        defaultValue={{ start: '2026-03', end: '2026-09' }}
      >
        <MonthCalendarParts parts={MonthRangeCalendar} />
      </MonthRangeCalendar.Root>
    ),
  },
  YearCalendar: {
    covers: ['year-calendar'],
    render: () => (
      <YearCalendar.Root aria-label="Year" name="year" today="2026-11-07" defaultValue="2026">
        <YearCalendarParts parts={YearCalendar} />
      </YearCalendar.Root>
    ),
  },
  YearRangeCalendar: {
    covers: ['year-range-calendar'],
    render: () => (
      <YearRangeCalendar.Root
        aria-label="Years"
        name="years"
        today="2026-11-07"
        defaultValue={{ start: '2024', end: '2028' }}
      >
        <YearCalendarParts parts={YearRangeCalendar} />
      </YearRangeCalendar.Root>
    ),
  },
  MonthField: {
    covers: ['month-field'],
    render: () => (
      <MonthField.Root aria-label="Expiry" name="expiry" defaultValue="2026-11">
        <MonthField.Input />
        <MonthField.Clear />
      </MonthField.Root>
    ),
  },
  YearField: {
    covers: ['year-field'],
    render: () => (
      <YearField.Root aria-label="Year" name="year" defaultValue="2026">
        <YearField.Input />
        <YearField.Clear />
      </YearField.Root>
    ),
  },
  DateField: {
    covers: ['date-field'],
    render: () => (
      <DateField.Root aria-label="Birthday" name="birthday" defaultValue="2026-11-07">
        <DateField.Input />
        <DateField.Clear />
      </DateField.Root>
    ),
  },
  DurationField: {
    covers: ['duration-field'],
    render: () => (
      <DurationField.Root aria-label="Length" name="length" defaultValue="PT1H30M">
        <DurationField.Input>
          {({ segments }) => (
            <For each={segments}>{(segment) => <DurationField.Segment segment={segment} />}</For>
          )}
        </DurationField.Input>
      </DurationField.Root>
    ),
  },
  TimeField: {
    covers: ['time-field'],
    render: () => (
      <TimeField.Root aria-label="Start" name="start" hourCycle={12}>
        <TimeField.Input>
          {({ segments }) => (
            <For each={segments}>{(segment) => <TimeField.Segment segment={segment} />}</For>
          )}
        </TimeField.Input>
      </TimeField.Root>
    ),
  },
  Timer: {
    covers: ['timer'],
    render: () => (
      <Timer.Root duration={300000}>
        <Timer.Label>Time left</Timer.Label>
        <Timer.Value>
          <Timer.Segment unit="minutes" />
          <Timer.Separator />
          <Timer.Segment unit="seconds" />
          <Timer.SegmentLabel unit="seconds" />
        </Timer.Value>
        <Timer.Trigger action="toggle">
          <svg viewBox="0 0 10 10" />
        </Timer.Trigger>
        <Timer.Trigger action="reset">Reset</Timer.Trigger>
      </Timer.Root>
    ),
  },
  MaskedInput: {
    covers: ['masked-input'],
    render: () => (
      <Field.Root>
        <Field.Label>Phone number</Field.Label>
        <MaskedInput.Root name="phone" mask="(999) 999-9999" defaultValue="555">
          <MaskedInput.Input />
          <MaskedInput.Guide />
        </MaskedInput.Root>
      </Field.Root>
    ),
  },
  CurrencyInput: {
    covers: ['currency-input'],
    render: () => (
      <Field.Root>
        <Field.Label>Price</Field.Label>
        <CurrencyInput.Root
          name="price"
          currency="USD"
          locale="en-US"
          min="0"
          defaultValue="1234.5"
        >
          <CurrencyInput.Input />
        </CurrencyInput.Root>
      </Field.Root>
    ),
  },
  TextareaAutosize: {
    covers: ['textarea-autosize'],
    render: () => (
      <Field.Root>
        <Field.Label>Message</Field.Label>
        <TextareaAutosize
          name="message"
          minRows={2}
          maxRows={6}
          placeholder="Write a message"
          defaultValue={'one\ntwo\nthree'}
        />
      </Field.Root>
    ),
  },
  PromptInput: {
    covers: ['prompt-input'],
    render: () => (
      <>
        <PromptInput.Root history={['first']}>
          <PromptInput.Input aria-label="Message" placeholder="Ask anything" maxRows={6} />
          <PromptInput.Submit />
        </PromptInput.Root>
        <PromptInput.Root submitMode="mod-enter" status="streaming">
          <PromptInput.Input aria-label="Message" defaultValue="Draft" />
          <PromptInput.Submit>Stop</PromptInput.Submit>
        </PromptInput.Root>
      </>
    ),
  },
  InlineCompletion: {
    covers: ['inline-completion'],
    render: () => (
      <>
        <InlineCompletion.Root>
          <InlineCompletion.Input aria-label="Reply" defaultValue="Hello" />
          <InlineCompletion.Ghost />
          <InlineCompletion.Accept>Accept</InlineCompletion.Accept>
        </InlineCompletion.Root>
        <InlineCompletion.Root defaultSuggestion=" world">
          <PromptInput.Root>
            <PromptInput.Input aria-label="Message" />
          </PromptInput.Root>
          <InlineCompletion.Ghost />
        </InlineCompletion.Root>
      </>
    ),
  },
  PhoneInput: {
    covers: ['phone-input'],
    render: () => (
      <>
        <Field.Root name="phone">
          <Field.Label>Phone</Field.Label>
          <PhoneInput.Root metadata={phoneMetadata} locale="en" defaultValue="+905321234567">
            <PhoneInput.Trigger aria-label="Country">
              <PhoneInput.Flag />
              <PhoneInput.CallingCode />
              <PhoneInput.Icon />
            </PhoneInput.Trigger>
            <PhoneInput.Input />
            <PhoneInput.Portal>
              <PhoneInput.Positioner>
                <PhoneInput.Popup>
                  <PhoneInput.Search aria-label="Search countries" />
                  <PhoneInput.Empty>No country found</PhoneInput.Empty>
                  <PhoneInput.List>
                    {(region: string) => (
                      <PhoneInput.Item value={region}>
                        <PhoneInput.Flag />
                        {region}
                        <PhoneInput.CallingCode />
                      </PhoneInput.Item>
                    )}
                  </PhoneInput.List>
                </PhoneInput.Popup>
              </PhoneInput.Positioner>
            </PhoneInput.Portal>
          </PhoneInput.Root>
        </Field.Root>
        <PhoneInput.Root
          metadata={phoneMetadata}
          locale="en"
          defaultCountry="TR"
          name="tel"
          countryName="country"
        >
          <PhoneInput.Trigger aria-label="Country">
            <PhoneInput.Value placeholder="Country" />
          </PhoneInput.Trigger>
          <PhoneInput.CallingCode />
          <PhoneInput.Input aria-label="Phone" />
        </PhoneInput.Root>
      </>
    ),
  },
  ImageCompare: {
    covers: ['image-compare'],
    render: () => (
      <>
        <ImageCompare.Root>
          <ImageCompare.Before>Before</ImageCompare.Before>
          <ImageCompare.After>After</ImageCompare.After>
          <ImageCompare.Divider />
          <ImageCompare.Handle aria-label="Comparison" />
        </ImageCompare.Root>
        <ImageCompare.Root defaultValue={25} orientation="vertical" step={0.5}>
          <ImageCompare.Before>Before</ImageCompare.Before>
          <ImageCompare.After>After</ImageCompare.After>
          <ImageCompare.Handle aria-label="Comparison" />
        </ImageCompare.Root>
      </>
    ),
  },
  AlphabetIndex: {
    covers: ['alphabet-index'],
    render: () => (
      <AlphabetIndex.Root>
        <AlphabetIndex.Section value="A">Ada</AlphabetIndex.Section>
        <AlphabetIndex.Section value="C">Cem</AlphabetIndex.Section>
        <AlphabetIndex.List>
          <AlphabetIndex.Item value="A">A</AlphabetIndex.Item>
          <AlphabetIndex.Item value="B" disabled>
            B
          </AlphabetIndex.Item>
          <AlphabetIndex.Item value="C">C</AlphabetIndex.Item>
        </AlphabetIndex.List>
        <AlphabetIndex.Bubble />
      </AlphabetIndex.Root>
    ),
  },
  VoiceRecorder: {
    covers: ['voice-recorder'],
    render: () => (
      <VoiceRecorder.Root name="message">
        <VoiceRecorder.Trigger>Record</VoiceRecorder.Trigger>
        <VoiceRecorder.Pause />
        <VoiceRecorder.Cancel />
        <VoiceRecorder.Time />
        <VoiceRecorder.Waveform />
        <VoiceRecorder.Audio />
        <VoiceRecorder.Error />
        <VoiceRecorder.Status />
      </VoiceRecorder.Root>
    ),
  },
  SearchHighlight: {
    covers: ['search-highlight'],
    render: () => (
      <SearchHighlight.Root defaultQuery="Saved">
        <SearchHighlight.Search>
          <SearchField.Input aria-label="Find" />
        </SearchHighlight.Search>
        <SearchHighlight.Count />
        <SearchHighlight.Previous>Previous</SearchHighlight.Previous>
        <SearchHighlight.Next>Next</SearchHighlight.Next>
        <SearchHighlight.Content>Saved addresses</SearchHighlight.Content>
      </SearchHighlight.Root>
    ),
  },
  PaymentCard: {
    covers: ['payment-card'],
    render: () => (
      <PaymentCard.Root>
        <Field.Root name="number">
          <Field.Label>Card number</Field.Label>
          <PaymentCard.Number defaultValue="4111111111111111" />
          <Field.Description>
            <PaymentCard.Brand />
          </Field.Description>
        </Field.Root>
        <PaymentCard.Expiry aria-label="Expiry date (MM/YY)" defaultValue="1229" />
        <PaymentCard.Cvc aria-label="Security code" />
      </PaymentCard.Root>
    ),
  },
  CameraCapture: {
    covers: ['camera-capture'],
    render: () => (
      <CameraCapture.Root>
        <CameraCapture.Video />
        <CameraCapture.Preview />
        <CameraCapture.ErrorMessage />
        <CameraCapture.StartTrigger>Start camera</CameraCapture.StartTrigger>
        <CameraCapture.CaptureTrigger>Take photo</CameraCapture.CaptureTrigger>
        <CameraCapture.RetakeTrigger>Retake</CameraCapture.RetakeTrigger>
        <CameraCapture.ConfirmTrigger>Use photo</CameraCapture.ConfirmTrigger>
        <CameraCapture.StopTrigger>Stop</CameraCapture.StopTrigger>
        <CameraCapture.DeviceSelect />
      </CameraCapture.Root>
    ),
  },
  AnnouncementBanner: {
    covers: ['announcement-banner'],
    render: () => (
      <AnnouncementBanner.Root items={[{ value: 'outage', priority: 1 }, { value: 'release' }]}>
        <AnnouncementBanner.Status />
        <AnnouncementBanner.Region>
          <AnnouncementBanner.Item value="outage">
            Uploads are failing.
            <AnnouncementBanner.Close>x</AnnouncementBanner.Close>
          </AnnouncementBanner.Item>
          <AnnouncementBanner.Item value="release">
            Version 4 is out.
            <AnnouncementBanner.Close>x</AnnouncementBanner.Close>
          </AnnouncementBanner.Item>
        </AnnouncementBanner.Region>
      </AnnouncementBanner.Root>
    ),
  },
  DrillDownMenu: {
    covers: ['drill-down-menu'],
    render: () => (
      <DrillDownMenu.Root aria-label="All departments" defaultPath={['men']}>
        <DrillDownMenu.Viewport>
          <DrillDownMenu.Level id="departments">
            <DrillDownMenu.List>
              <DrillDownMenu.Item>
                <DrillDownMenu.Trigger value="men">Men</DrillDownMenu.Trigger>
              </DrillDownMenu.Item>
              <DrillDownMenu.Item>
                <DrillDownMenu.Link href="#women">Women</DrillDownMenu.Link>
              </DrillDownMenu.Item>
            </DrillDownMenu.List>
          </DrillDownMenu.Level>
          <DrillDownMenu.Level id="departments-men" value="men">
            <DrillDownMenu.Back>All departments</DrillDownMenu.Back>
            <DrillDownMenu.Title>Men</DrillDownMenu.Title>
            <DrillDownMenu.List>
              <DrillDownMenu.Item>
                <DrillDownMenu.Link href="#men" active>
                  All Men
                </DrillDownMenu.Link>
              </DrillDownMenu.Item>
            </DrillDownMenu.List>
          </DrillDownMenu.Level>
        </DrillDownMenu.Viewport>
      </DrillDownMenu.Root>
    ),
  },
  SectionNav: {
    covers: ['section-nav'],
    render: () => (
      <SectionNav.Root aria-label="Repository">
        <SectionNav.List>
          <SectionNav.Item>
            <SectionNav.Link href="/code" active>
              Code
            </SectionNav.Link>
          </SectionNav.Item>
          <SectionNav.Item>
            <SectionNav.Link href="/issues">Issues 12</SectionNav.Link>
          </SectionNav.Item>
          <SectionNav.Indicator renderBeforeHydration />
        </SectionNav.List>
      </SectionNav.Root>
    ),
  },
  BottomNavigation: {
    covers: ['bottom-navigation'],
    render: () => (
      <BottomNavigation.Root aria-label="Main">
        <BottomNavigation.List>
          <BottomNavigation.Item>
            <BottomNavigation.Link href="/home" active>
              <BottomNavigation.Icon>H</BottomNavigation.Icon>
              <BottomNavigation.Label>Home</BottomNavigation.Label>
            </BottomNavigation.Link>
          </BottomNavigation.Item>
          <BottomNavigation.Item>
            <BottomNavigation.Link href="/inbox">
              <BottomNavigation.Icon>I</BottomNavigation.Icon>
              <BottomNavigation.Label>Inbox</BottomNavigation.Label>
              <BottomNavigation.Badge>3</BottomNavigation.Badge>
            </BottomNavigation.Link>
          </BottomNavigation.Item>
        </BottomNavigation.List>
      </BottomNavigation.Root>
    ),
  },
  Log: {
    covers: ['log'],
    render: () => (
      <Log.Root>
        <Log.Viewport aria-label="Build output" renderBeforeHydration>
          <Log.Content>
            <Log.Item>Installing</Log.Item>
            <Log.Item>Compiling</Log.Item>
            <Log.Item pending>Testing</Log.Item>
          </Log.Content>
        </Log.Viewport>
        <Log.JumpToEnd />
        <Log.Status />
      </Log.Root>
    ),
  },
  WheelPicker: {
    covers: ['wheel-picker'],
    render: () => (
      <WheelPicker.Root aria-label="Time">
        <WheelPicker.Indicator />
        <WheelPicker.ColumnLabel>Hour</WheelPicker.ColumnLabel>
        <WheelPicker.Column name="hour" items={['07', '08', '09']} defaultValue="08">
          {(item) => <WheelPicker.Item value={item}>{item}</WheelPicker.Item>}
        </WheelPicker.Column>
      </WheelPicker.Root>
    ),
  },
  ReasoningDisclosure: {
    covers: ['reasoning-disclosure'],
    render: () => (
      <ReasoningDisclosure.Root defaultOpen duration={65000}>
        <ReasoningDisclosure.Trigger>
          Thinking <ReasoningDisclosure.Time />
        </ReasoningDisclosure.Trigger>
        <ReasoningDisclosure.Panel>
          <ReasoningDisclosure.Viewport>The question asks for a list.</ReasoningDisclosure.Viewport>
        </ReasoningDisclosure.Panel>
        <ReasoningDisclosure.Status />
      </ReasoningDisclosure.Root>
    ),
  },
  MessageThread: {
    covers: ['message-thread'],
    render: () => (
      <MessageThread.Root locale="en-US" timeZone="UTC">
        <MessageThread.Viewport aria-label="Conversation" renderBeforeHydration>
          <MessageThread.Content>
            <MessageThread.DateSeparator date={Date.UTC(2026, 0, 5, 9, 30)} />
            <MessageThread.Message messageId="a" own>
              <MessageThread.Author>Ada</MessageThread.Author>
              <MessageThread.Time date={Date.UTC(2026, 0, 5, 9, 30)} />
              <MessageThread.Body>Is the report ready?</MessageThread.Body>
            </MessageThread.Message>
            <MessageThread.UnreadMarker />
            <MessageThread.Message messageId="b" pending>
              <MessageThread.Author>Grace</MessageThread.Author>
              <MessageThread.Time date={Date.UTC(2026, 0, 5, 9, 30)} />
              <MessageThread.Body>Sending</MessageThread.Body>
              <MessageThread.Branches defaultBranch={1} branchCount={3}>
                <MessageThread.BranchPrevious>{'<'}</MessageThread.BranchPrevious>
                <MessageThread.BranchCount />
                <MessageThread.BranchNext>{'>'}</MessageThread.BranchNext>
              </MessageThread.Branches>
            </MessageThread.Message>
          </MessageThread.Content>
        </MessageThread.Viewport>
        <MessageThread.JumpToEnd />
        <MessageThread.Status />
      </MessageThread.Root>
    ),
  },
  ListDetail: {
    covers: ['list-detail'],
    render: () => (
      <ListDetail.Root defaultValue="a">
        <ListDetail.List>
          <ListDetail.Item value="a">First</ListDetail.Item>
          <ListDetail.Item value="b" disabled>
            Second
          </ListDetail.Item>
        </ListDetail.List>
        <ListDetail.Detail>
          <ListDetail.Back>Back</ListDetail.Back>
          <ListDetail.Title>Subject</ListDetail.Title>
          <ListDetail.Empty>Nothing open</ListDetail.Empty>
        </ListDetail.Detail>
      </ListDetail.Root>
    ),
  },
  LinkCard: {
    covers: ['link-card'],
    render: () => (
      <LinkCard.Root>
        <h3>
          <LinkCard.Link href="/post">Title</LinkCard.Link>
        </h3>
        <p>Text</p>
        <button type="button">Save</button>
      </LinkCard.Root>
    ),
  },
  SwipeActions: {
    covers: ['swipe-actions'],
    render: () => (
      <SwipeActions.Root>
        <SwipeActions.Actions side="start">
          <SwipeActions.Action>Pin</SwipeActions.Action>
        </SwipeActions.Actions>
        <SwipeActions.Content>
          Report.pdf
          <SwipeActions.Trigger aria-label="More actions for Report.pdf">More</SwipeActions.Trigger>
        </SwipeActions.Content>
        <SwipeActions.Actions side="end">
          <SwipeActions.Action>Archive</SwipeActions.Action>
          <SwipeActions.Action fullSwipe>Delete</SwipeActions.Action>
        </SwipeActions.Actions>
      </SwipeActions.Root>
    ),
  },
  AnimatedImage: {
    covers: ['animated-image'],
    render: () => (
      <>
        <AnimatedImage.Root>
          <AnimatedImage.PlayControl />
          <AnimatedImage.Image alt="A cat" src="/cat.gif" stillSrc="/cat.png" />
        </AnimatedImage.Root>
        <AnimatedImage.Root>
          <AnimatedImage.PlayControl />
          <AnimatedImage.Image alt="A cat" src="/cat.gif" />
          <AnimatedImage.Still />
        </AnimatedImage.Root>
      </>
    ),
  },
  Marquee: {
    covers: ['marquee'],
    render: () => (
      <Marquee.Root aria-label="Partners">
        <Marquee.PlayControl>
          <svg viewBox="0 0 10 10" />
        </Marquee.PlayControl>
        <Marquee.Viewport style={{ width: '400px', gap: '24px' }}>
          <Marquee.Content>
            <a href="#a">A</a>
            <a href="#b">B</a>
          </Marquee.Content>
        </Marquee.Viewport>
      </Marquee.Root>
    ),
  },
  Scheduler: {
    covers: ['scheduler'],
    render: () => (
      <Scheduler.Root
        defaultView="day"
        defaultDate="2026-11-10"
        today="2026-11-10"
        now="2026-11-10T09:10"
        minTime="09:00"
        maxTime="10:00"
        events={[SCHEDULER_EVENT]}
      >
        <Scheduler.Heading />
        <Scheduler.PrevButton>
          <svg aria-hidden="true" viewBox="0 0 10 10" />
        </Scheduler.PrevButton>
        <Scheduler.TodayButton>Today</Scheduler.TodayButton>
        <Scheduler.NextButton>
          <svg aria-hidden="true" viewBox="0 0 10 10" />
        </Scheduler.NextButton>
        <Scheduler.Grid>
          {(grid) => (
            <>
              <Scheduler.GridHeader>
                <Scheduler.GridRow>
                  <Scheduler.HeaderCell />
                  <For each={grid.days}>{(day) => <Scheduler.HeaderCell date={day.date} />}</For>
                </Scheduler.GridRow>
              </Scheduler.GridHeader>
              <Scheduler.GridBody>
                <For each={grid.rows}>
                  {(row) => (
                    <Scheduler.GridRow>
                      <Scheduler.RowHeader time={hourTime(row)} />
                      <For each={row.slots}>
                        {(slot) => (
                          <Scheduler.Slot start={slot.start}>
                            <For each={slot.events}>
                              {(segment) => (
                                <>
                                  <Scheduler.Event event={SCHEDULER_EVENT} segment={segment}>
                                    Standup
                                  </Scheduler.Event>
                                  <Scheduler.MoveHandle event={SCHEDULER_EVENT} segment={segment} />
                                </>
                              )}
                            </For>
                          </Scheduler.Slot>
                        )}
                      </For>
                    </Scheduler.GridRow>
                  )}
                </For>
              </Scheduler.GridBody>
              <Scheduler.Placeholder />
              <Scheduler.NowIndicator />
            </>
          )}
        </Scheduler.Grid>
      </Scheduler.Root>
    ),
  },
  SegmentGroup: {
    covers: ['segment-group'],
    render: () => (
      <SegmentGroup.Root aria-label="View" name="view" defaultValue="week">
        <SegmentGroup.Indicator renderBeforeHydration />
        <SegmentGroup.Item value="day">Day</SegmentGroup.Item>
        <SegmentGroup.Item value="week">Week</SegmentGroup.Item>
        <SegmentGroup.Item value="month">Month</SegmentGroup.Item>
      </SegmentGroup.Root>
    ),
  },
  MediaPlayer: {
    covers: ['media-player'],
    render: () => (
      <MediaPlayer.Root aria-label="Talk">
        <MediaPlayer.Media src="talk.mp4" preload="metadata" />
        <MediaPlayer.Error />
        <MediaPlayer.Controls>
          <MediaPlayer.PlayButton />
          <MediaPlayer.SeekButton amount={-10} />
          <MediaPlayer.SeekButton />
          <MediaPlayer.Seek>
            <MediaPlayer.SeekControl>
              <MediaPlayer.SeekTrack>
                <MediaPlayer.SeekBuffered />
                <MediaPlayer.SeekIndicator />
                <MediaPlayer.SeekThumb />
              </MediaPlayer.SeekTrack>
            </MediaPlayer.SeekControl>
          </MediaPlayer.Seek>
          <MediaPlayer.Time />
          <MediaPlayer.Time type="duration" />
          <MediaPlayer.MuteButton />
          <MediaPlayer.Volume>
            <MediaPlayer.VolumeControl>
              <MediaPlayer.VolumeTrack>
                <MediaPlayer.VolumeIndicator />
                <MediaPlayer.VolumeThumb />
              </MediaPlayer.VolumeTrack>
            </MediaPlayer.VolumeControl>
          </MediaPlayer.Volume>
          <MediaPlayer.CaptionsButton />
          <MediaPlayer.PictureInPictureButton />
          <MediaPlayer.FullscreenButton />
        </MediaPlayer.Controls>
      </MediaPlayer.Root>
    ),
  },
  MentionInput: {
    covers: ['mention-input'],
    render: () => (
      <MentionInput.Root items={tags} defaultValue="Hi @ta">
        <MentionInput.Input aria-label="Comment" />
        <MentionInput.Portal>
          <MentionInput.Positioner>
            <MentionInput.Popup>
              <MentionInput.Empty>No tags found.</MentionInput.Empty>
              <MentionInput.List>
                {(tag: string) => <MentionInput.Item value={tag}>{tag}</MentionInput.Item>}
              </MentionInput.List>
            </MentionInput.Popup>
          </MentionInput.Positioner>
        </MentionInput.Portal>
      </MentionInput.Root>
    ),
  },
  TokenField: {
    covers: ['token-field'],
    render: () => (
      <TokenField.Root
        items={tags}
        name="message"
        defaultValue={[
          { type: 'text', text: 'Ask ' },
          { type: 'token', text: '@fix' },
        ]}
      >
        <TokenField.Input aria-label="Message" />
        <TokenField.Portal>
          <TokenField.Positioner>
            <TokenField.Popup>
              <TokenField.Empty>No tags found.</TokenField.Empty>
              <TokenField.List>
                {(tag: string) => <TokenField.Item value={tag}>{tag}</TokenField.Item>}
              </TokenField.List>
            </TokenField.Popup>
          </TokenField.Positioner>
        </TokenField.Portal>
      </TokenField.Root>
    ),
  },
  TransferList: {
    covers: ['transfer-list'],
    render: () => (
      <TransferList.Root
        aria-label="Upgrades"
        name="upgrades"
        items={['Sunroof', 'Tow hitch', 'Roof rack']}
        defaultValue={['Tow hitch']}
      >
        <TransferList.Source>
          <TransferList.Label>Available</TransferList.Label>
          <TransferList.Filter aria-label="Filter available" />
          <TransferList.List>
            {(item: string) => (
              <TransferList.Item value={item}>
                <TransferList.ItemText>{item}</TransferList.ItemText>
                <TransferList.ItemIndicator keepMounted />
              </TransferList.Item>
            )}
          </TransferList.List>
          <TransferList.Empty>No items available</TransferList.Empty>
        </TransferList.Source>
        <TransferList.Action action="moveToTarget">Add</TransferList.Action>
        <TransferList.Action action="moveAllToTarget" />
        <TransferList.Action action="moveToSource">Remove</TransferList.Action>
        <TransferList.Target>
          <TransferList.Label>Chosen</TransferList.Label>
          <TransferList.List>
            {(item: string) => (
              <TransferList.Item value={item}>
                <TransferList.ItemText>{item}</TransferList.ItemText>
              </TransferList.Item>
            )}
          </TransferList.List>
          <TransferList.Empty>No items chosen</TransferList.Empty>
        </TransferList.Target>
      </TransferList.Root>
    ),
  },
  WeekCalendar: {
    covers: ['week-calendar'],
    render: () => (
      <WeekCalendar.Root aria-label="Week" name="week" today="2026-11-11" defaultValue="2026-11-11">
        <WeekMonth />
      </WeekCalendar.Root>
    ),
  },
  WeekPicker: {
    covers: ['week-picker'],
    render: (props) => (
      <WeekPicker.Root
        defaultOpen={props.open}
        name="week"
        today="2026-11-11"
        defaultValue="2026-11-11"
      >
        <WeekPicker.Trigger aria-label="Week">
          <WeekPicker.Value />
        </WeekPicker.Trigger>
        <WeekPicker.Portal>
          <WeekPicker.Positioner>
            <WeekPicker.Popup>
              <WeekPicker.Calendar>
                <WeekMonth />
              </WeekPicker.Calendar>
              <WeekPicker.Close>Close</WeekPicker.Close>
            </WeekPicker.Popup>
          </WeekPicker.Positioner>
        </WeekPicker.Portal>
      </WeekPicker.Root>
    ),
  },
  InfiniteScroll: {
    covers: ['infinite-scroll'],
    render: () => (
      <InfiniteScroll.Root hasMore={false}>
        <InfiniteScroll.Sentinel side="start">
          <InfiniteScroll.Trigger side="start">Load earlier</InfiniteScroll.Trigger>
        </InfiniteScroll.Sentinel>
        <InfiniteScroll.Feed aria-label="Posts">
          <InfiniteScroll.Article index={0} aria-label="First">
            First
          </InfiniteScroll.Article>
          <InfiniteScroll.Article index={1} aria-label="Second">
            Second
          </InfiniteScroll.Article>
        </InfiniteScroll.Feed>
        <InfiniteScroll.Sentinel>
          <InfiniteScroll.Loading>Loading</InfiniteScroll.Loading>
          <InfiniteScroll.Error>
            Failed <InfiniteScroll.Trigger>Retry</InfiniteScroll.Trigger>
          </InfiniteScroll.Error>
          <InfiniteScroll.End>No more posts</InfiniteScroll.End>
        </InfiniteScroll.Sentinel>
      </InfiniteScroll.Root>
    ),
  },
  OverflowList: {
    covers: ['overflow-list'],
    render: () => (
      <OverflowList.Root maxVisibleItems={2} style={{ display: 'flex' }}>
        <OverflowList.Item value="A">A</OverflowList.Item>
        <OverflowList.Item value="B">B</OverflowList.Item>
        <OverflowList.Item value="C">C</OverflowList.Item>
        <OverflowList.Indicator>
          {(state: OverflowList.Indicator.State) => <button type="button">{state.label}</button>}
        </OverflowList.Indicator>
        <OverflowList.HiddenItems>
          {(entry: OverflowList.HiddenItems.Entry) => <span>{entry.value}</span>}
        </OverflowList.HiddenItems>
      </OverflowList.Root>
    ),
  },
  OverflowListToolbar: {
    covers: [],
    render: () => (
      <Toolbar.Root
        aria-label="Formatting"
        style={{ display: 'flex' }}
        render={(props: Record<string, unknown>) => (
          <OverflowList.Root maxVisibleItems={2} {...props} />
        )}
      >
        <OverflowList.Item
          value="A"
          render={(props: Record<string, unknown>) => <Toolbar.Button {...props} />}
        >
          A
        </OverflowList.Item>
        <OverflowList.Item
          value="B"
          render={(props: Record<string, unknown>) => <Toolbar.Button {...props} />}
        >
          B
        </OverflowList.Item>
        <OverflowList.Item
          value="C"
          render={(props: Record<string, unknown>) => <Toolbar.Button {...props} />}
        >
          C
        </OverflowList.Item>
        <OverflowList.Indicator>
          {(state: OverflowList.Indicator.State) => (
            <Toolbar.Button aria-label={state.label}>{`${state.hiddenCount} more`}</Toolbar.Button>
          )}
        </OverflowList.Indicator>
      </Toolbar.Root>
    ),
  },
  VisuallyHidden: {
    covers: ['visually-hidden'],
    render: () => (
      <button type="button">
        <svg aria-hidden="true" />
        <VisuallyHidden>Settings</VisuallyHidden>
      </button>
    ),
  },
  SkipNavLink: {
    covers: ['skip-nav-link'],
    render: () => (
      <>
        <SkipNavLink>Skip to main content</SkipNavLink>
        <main id="main-content">Content</main>
      </>
    ),
  },
  Sticky: {
    covers: ['sticky'],
    render: () => (
      <>
        <Sticky>
          <a href="/home">Home</a>
        </Sticky>
        <Sticky side="bottom" revealTarget={() => document.body}>
          <button type="button">Buy</button>
        </Sticky>
      </>
    ),
  },
  SaveBar: {
    covers: ['save-bar'],
    render: () => (
      <SaveBar.Root>
        <SaveBar.Bar>
          Unsaved changes
          <SaveBar.Discard>Discard</SaveBar.Discard>
          <SaveBar.Save>Save</SaveBar.Save>
        </SaveBar.Bar>
        <SaveBar.Status />
      </SaveBar.Root>
    ),
  },
  Header: {
    covers: ['header'],
    render: () => (
      <Header.Root>
        <Header.Row scrollPolicy="static">Free shipping</Header.Row>
        <Header.Row>
          <a href="/home">Shop</a>
        </Header.Row>
        <Header.Row scrollPolicy="hide">Departments</Header.Row>
      </Header.Root>
    ),
  },
  Repeater: {
    covers: ['repeater'],
    render: () => (
      <Repeater.Root name="lines" defaultValue={['a', 'b']}>
        <Repeater.List>
          {(line: string, row: { key: string | number }) => (
            <Repeater.Item value={line}>
              <Repeater.Handle />
              <span>{row.key}</span>
              <Repeater.MoveButton to="next">Down</Repeater.MoveButton>
              <Repeater.Remove />
            </Repeater.Item>
          )}
        </Repeater.List>
        <Repeater.Add>Add line</Repeater.Add>
        <Repeater.Undo>Undo remove</Repeater.Undo>
      </Repeater.Root>
    ),
  },
  Stories: {
    covers: ['stories'],
    render: () => (
      <Stories.Root count={2} defaultPlaying={false} aria-label="Lisbon">
        <Stories.Progress>
          <Stories.ProgressSegment index={0} />
          <Stories.ProgressSegment index={1} />
        </Stories.Progress>
        <Stories.AutoplayControl />
        <Stories.MuteButton />
        <Stories.Viewport>
          <Stories.Item index={0}>Harbour</Stories.Item>
          <Stories.Item index={1}>Tram</Stories.Item>
        </Stories.Viewport>
        <Stories.Previous />
        <Stories.Next />
      </Stories.Root>
    ),
  },
  LoadingOverlay: {
    covers: ['loading-overlay'],
    render: () => (
      <LoadingOverlay.Root loading delay={0}>
        <LoadingOverlay.Content>Saved addresses</LoadingOverlay.Content>
        <LoadingOverlay.Overlay>Saving</LoadingOverlay.Overlay>
      </LoadingOverlay.Root>
    ),
  },
  RollingNumber: {
    covers: ['rolling-number'],
    render: () => (
      <p>
        <RollingNumber
          value={1234.5}
          locale="en-US"
          format={{ style: 'currency', currency: 'USD' }}
          announce
        />
      </p>
    ),
  },
  ZoomableView: {
    covers: ['zoomable-view'],
    render: () => (
      <ZoomableView.Root defaultZoom={2}>
        <ZoomableView.Viewport>
          <ZoomableView.Content>Map of the valley</ZoomableView.Content>
        </ZoomableView.Viewport>
        <ZoomableView.ZoomIn>+</ZoomableView.ZoomIn>
        <ZoomableView.ZoomOut>-</ZoomableView.ZoomOut>
        <ZoomableView.Reset>Fit</ZoomableView.Reset>
        <ZoomableView.Pan direction="up">Up</ZoomableView.Pan>
        <ZoomableView.Value />
      </ZoomableView.Root>
    ),
  },
  TableOfContents: {
    covers: ['table-of-contents'],
    render: () => (
      <TableOfContents.Root defaultValue="options">
        <TableOfContents.List>
          <TableOfContents.Item>
            <TableOfContents.Link href="#install">Install</TableOfContents.Link>
            <TableOfContents.List>
              <TableOfContents.Item>
                <TableOfContents.Link href="#options">Options</TableOfContents.Link>
              </TableOfContents.Item>
            </TableOfContents.List>
          </TableOfContents.Item>
          <TableOfContents.Item>
            <TableOfContents.Link href="#usage">Usage</TableOfContents.Link>
          </TableOfContents.Item>
        </TableOfContents.List>
      </TableOfContents.Root>
    ),
  },
  LiveAnnouncer: {
    covers: ['live-announcer'],
    render: () => <LiveAnnouncer />,
  },
  Hotkeys: {
    covers: ['hotkeys'],
    render: () => {
      const held: { button?: HTMLButtonElement } = {}
      onSettled(() => registerHotkey('Mod+K', () => {}, { control: held.button }))
      return (
        <button type="button" ref={(element) => (held.button = element)}>
          Search
        </button>
      )
    },
  },
  Presence: {
    covers: ['presence'],
    render: () => (
      <>
        <Presence present>Shown</Presence>
        <Presence present={false}>Absent</Presence>
        <Presence present={false} keepMounted>
          Kept
        </Presence>
      </>
    ),
  },
  SortableList: {
    covers: ['sortable-list'],
    render: () => (
      <SortableList.Root name="order" defaultValue={['Apples', 'Pears', 'Plums']}>
        <SortableList.List>
          {(item: string) => (
            <SortableList.Item value={item}>
              {item}
              <SortableList.MoveButton to="previous" />
              <SortableList.MoveButton to="next" />
              <SortableList.Handle />
            </SortableList.Item>
          )}
        </SortableList.List>
      </SortableList.Root>
    ),
  },
  DatePicker: {
    covers: ['date-picker'],
    render: (props) => (
      <DatePicker.Root
        defaultOpen={props.open}
        name="birthday"
        today="2026-11-07"
        defaultValue="2026-11-07"
      >
        <DatePicker.Control aria-label="Birthday">
          <DatePicker.Input />
          <DatePicker.Clear />
          <DatePicker.Trigger>Open</DatePicker.Trigger>
        </DatePicker.Control>
        <DatePicker.Portal>
          <DatePicker.Positioner>
            <DatePicker.Popup>
              <DatePicker.Preset value={(today) => today}>Today</DatePicker.Preset>
              <DatePicker.Calendar>
                <CalendarMonth parts={Calendar} />
              </DatePicker.Calendar>
              <DatePicker.Close>Close</DatePicker.Close>
            </DatePicker.Popup>
          </DatePicker.Positioner>
        </DatePicker.Portal>
      </DatePicker.Root>
    ),
  },
  DateRangePicker: {
    covers: ['date-range-picker'],
    render: (props) => (
      <DateRangePicker.Root
        defaultOpen={props.open}
        name="stay"
        today="2026-11-07"
        defaultValue={{ start: '2026-11-10', end: '2026-11-14' }}
      >
        <DateRangePicker.Control aria-label="Stay">
          <DateRangePicker.Input type="start" />
          <DateRangePicker.Separator>–</DateRangePicker.Separator>
          <DateRangePicker.Input type="end" />
          <DateRangePicker.Clear />
          <DateRangePicker.Trigger>Open</DateRangePicker.Trigger>
        </DateRangePicker.Control>
        <DateRangePicker.Portal>
          <DateRangePicker.Positioner>
            <DateRangePicker.Popup>
              <DateRangePicker.Calendar>
                <CalendarMonth parts={Calendar} />
              </DateRangePicker.Calendar>
              <DateRangePicker.Close>Close</DateRangePicker.Close>
            </DateRangePicker.Popup>
          </DateRangePicker.Positioner>
        </DateRangePicker.Portal>
      </DateRangePicker.Root>
    ),
  },
  MonthPicker: {
    covers: ['month-picker'],
    render: (props) => (
      <MonthPicker.Root
        defaultOpen={props.open}
        name="billing"
        today="2026-11-07"
        defaultValue="2026-11"
      >
        <MonthPicker.Control aria-label="Billing month">
          <MonthPicker.Input />
          <MonthPicker.Clear />
          <MonthPicker.Trigger>Open</MonthPicker.Trigger>
        </MonthPicker.Control>
        <MonthPicker.Portal>
          <MonthPicker.Positioner>
            <MonthPicker.Popup>
              <MonthPicker.Preset value={(today) => today}>This month</MonthPicker.Preset>
              <MonthPicker.Calendar>
                <MonthCalendarParts parts={MonthCalendar} />
              </MonthPicker.Calendar>
              <MonthPicker.Close>Close</MonthPicker.Close>
            </MonthPicker.Popup>
          </MonthPicker.Positioner>
        </MonthPicker.Portal>
      </MonthPicker.Root>
    ),
  },
  MonthRangePicker: {
    covers: ['month-range-picker'],
    render: (props) => (
      <MonthRangePicker.Root
        defaultOpen={props.open}
        name="season"
        today="2026-11-07"
        defaultValue={{ start: '2026-03', end: '2026-09' }}
      >
        <MonthRangePicker.Control aria-label="Season">
          <MonthRangePicker.Input type="start" />
          <MonthRangePicker.Separator>–</MonthRangePicker.Separator>
          <MonthRangePicker.Input type="end" />
          <MonthRangePicker.Clear />
          <MonthRangePicker.Trigger>Open</MonthRangePicker.Trigger>
        </MonthRangePicker.Control>
        <MonthRangePicker.Portal>
          <MonthRangePicker.Positioner>
            <MonthRangePicker.Popup>
              <MonthRangePicker.Calendar>
                <MonthCalendarParts parts={MonthCalendar} />
              </MonthRangePicker.Calendar>
              <MonthRangePicker.Close>Close</MonthRangePicker.Close>
            </MonthRangePicker.Popup>
          </MonthRangePicker.Positioner>
        </MonthRangePicker.Portal>
      </MonthRangePicker.Root>
    ),
  },
  Lightbox: {
    covers: ['lightbox'],
    render: (props) => (
      <Lightbox.Root
        defaultOpen={props.open}
        defaultValue={1}
        items={[
          { src: '/a.jpg', alt: 'A lake', width: 800, height: 600, caption: 'Lake' },
          { src: '/b.jpg', alt: 'A hill', width: 600, height: 800, caption: 'Hill' },
          { src: '/c.jpg', alt: 'A field', width: 800, height: 800, caption: 'Field' },
        ]}
      >
        <Lightbox.Trigger index={0}>A lake</Lightbox.Trigger>
        <Lightbox.Trigger index={1}>A hill</Lightbox.Trigger>
        <Lightbox.Portal>
          <Lightbox.Backdrop />
          <Lightbox.Popup>
            <Lightbox.Value />
            <Lightbox.ZoomOut />
            <Lightbox.ZoomIn />
            <Lightbox.Close />
            <Lightbox.Viewport>
              {(item, index) => (
                <Lightbox.Slide index={index}>
                  <Lightbox.Image index={index} />
                  <Lightbox.Caption index={index}>{item.caption}</Lightbox.Caption>
                </Lightbox.Slide>
              )}
            </Lightbox.Viewport>
            <Lightbox.Previous />
            <Lightbox.Next />
            <Lightbox.Thumbnails>
              <Lightbox.Thumbnail index={0} />
              <Lightbox.Thumbnail index={1} />
              <Lightbox.Thumbnail index={2} />
            </Lightbox.Thumbnails>
          </Lightbox.Popup>
        </Lightbox.Portal>
      </Lightbox.Root>
    ),
  },
  AvailabilityGrid: {
    covers: ['availability-grid'],
    render: () => (
      <AvailabilityGrid.Root
        minTime="09:00"
        maxTime="12:00"
        slotDuration={60}
        days={[1, 2]}
        defaultValue={[{ day: 1, start: '09:00', end: '11:00' }]}
        name="times"
      >
        <AvailabilityGrid.Grid>
          {(layout) => (
            <>
              <AvailabilityGrid.GridHeader>
                <AvailabilityGrid.GridRow>
                  <td />
                  <For each={layout.days}>
                    {(day) => <AvailabilityGrid.DayHeader day={day.day} />}
                  </For>
                </AvailabilityGrid.GridRow>
              </AvailabilityGrid.GridHeader>
              <AvailabilityGrid.GridBody>
                <For each={layout.rows}>
                  {(row) => (
                    <AvailabilityGrid.GridRow>
                      <AvailabilityGrid.TimeHeader time={row.time} />
                      <For each={layout.days}>
                        {(day) => <AvailabilityGrid.Cell day={day.day} time={row.time} />}
                      </For>
                    </AvailabilityGrid.GridRow>
                  )}
                </For>
              </AvailabilityGrid.GridBody>
            </>
          )}
        </AvailabilityGrid.Grid>
        <AvailabilityGrid.ActiveCell />
        <AvailabilityGrid.Legend>
          <For each={[0, 1, 2, 3, 4]}>
            {(level) => <AvailabilityGrid.LegendItem level={level} />}
          </For>
        </AvailabilityGrid.Legend>
      </AvailabilityGrid.Root>
    ),
  },
  CalendarHeatmap: {
    covers: ['calendar-heatmap'],
    render: () => (
      <CalendarHeatmap.Root
        start="2026-01-01"
        end="2026-03-31"
        today="2026-03-10"
        selectionMode="range"
        data={{ '2026-01-05': 3, '2026-02-10': 9, '2026-03-10': 6 }}
      >
        <CalendarHeatmap.Viewport>
          <CalendarHeatmap.Grid>
            {(layout) => (
              <>
                <CalendarHeatmap.Caption>Activity</CalendarHeatmap.Caption>
                <CalendarHeatmap.GridHeader>
                  <CalendarHeatmap.GridRow>
                    <CalendarHeatmap.CornerCell />
                    <For each={layout.months}>
                      {(month) => <CalendarHeatmap.MonthHeader month={month.month} />}
                    </For>
                  </CalendarHeatmap.GridRow>
                </CalendarHeatmap.GridHeader>
                <CalendarHeatmap.GridBody>
                  <For each={layout.rows}>
                    {(row) => (
                      <CalendarHeatmap.GridRow>
                        <CalendarHeatmap.WeekdayHeader weekday={row.weekday!.weekday} />
                        <For each={row.days}>
                          {(day) => <CalendarHeatmap.Cell date={day.date} />}
                        </For>
                      </CalendarHeatmap.GridRow>
                    )}
                  </For>
                </CalendarHeatmap.GridBody>
              </>
            )}
          </CalendarHeatmap.Grid>
        </CalendarHeatmap.Viewport>
        <CalendarHeatmap.Legend>
          <For each={[0, 1, 2, 3, 4]}>
            {(level) => <CalendarHeatmap.LegendItem level={level} />}
          </For>
        </CalendarHeatmap.Legend>
        <CalendarHeatmap.ActiveDay />
      </CalendarHeatmap.Root>
    ),
  },
  Sidebar: {
    covers: ['sidebar'],
    render: () => (
      <>
        <Sidebar.Root drawerQuery={null}>
          <Sidebar.Trigger />
          <Sidebar.Panel>
            <Sidebar.Header>Acme</Sidebar.Header>
            <Sidebar.Content>
              <Sidebar.Nav aria-label="Main">
                <Sidebar.Group>
                  <Sidebar.GroupLabel>Platform</Sidebar.GroupLabel>
                  <Sidebar.GroupTrigger>Toggle</Sidebar.GroupTrigger>
                  <Sidebar.GroupContent>
                    <Sidebar.Menu>
                      <Sidebar.MenuItem>
                        <Sidebar.MenuButton href="#home" active>
                          <Sidebar.MenuLabel>Home</Sidebar.MenuLabel>
                        </Sidebar.MenuButton>
                        <Sidebar.MenuBadge>3</Sidebar.MenuBadge>
                        <Sidebar.MenuAction>More</Sidebar.MenuAction>
                      </Sidebar.MenuItem>
                      <Sidebar.MenuItem defaultOpen>
                        <Sidebar.SubmenuTrigger>
                          <Sidebar.MenuLabel>Settings</Sidebar.MenuLabel>
                        </Sidebar.SubmenuTrigger>
                        <Sidebar.Submenu>
                          <Sidebar.Menu>
                            <Sidebar.MenuItem>
                              <Sidebar.MenuButton href="#profile">
                                <Sidebar.MenuLabel>Profile</Sidebar.MenuLabel>
                              </Sidebar.MenuButton>
                            </Sidebar.MenuItem>
                          </Sidebar.Menu>
                        </Sidebar.Submenu>
                      </Sidebar.MenuItem>
                    </Sidebar.Menu>
                  </Sidebar.GroupContent>
                </Sidebar.Group>
              </Sidebar.Nav>
            </Sidebar.Content>
            <Sidebar.Footer>Account</Sidebar.Footer>
            <Sidebar.Close />
          </Sidebar.Panel>
          <Sidebar.ResizeHandle />
        </Sidebar.Root>
        <p>after</p>
      </>
    ),
  },
  TimePicker: {
    covers: ['time-picker'],
    render: (props) => (
      <TimePicker.Root
        defaultOpen={props.open}
        name="start"
        locale="en-US"
        now="09:00"
        defaultValue="09:30"
      >
        <TimePicker.Control aria-label="Start time">
          <TimePicker.Input />
          <TimePicker.Clear />
          <TimePicker.Trigger>Open</TimePicker.Trigger>
        </TimePicker.Control>
        <TimePicker.Portal>
          <TimePicker.Positioner>
            <TimePicker.Popup>
              <TimePicker.Preset value="12:00">Noon</TimePicker.Preset>
              <TimePicker.List step={3600} />
              <TimePicker.Close>Close</TimePicker.Close>
            </TimePicker.Popup>
          </TimePicker.Positioner>
        </TimePicker.Portal>
      </TimePicker.Root>
    ),
  },
  TimeRangePicker: {
    covers: ['time-range-picker'],
    render: (props) => (
      <TimeRangePicker.Root
        defaultOpen={props.open}
        name="shift"
        locale="en-US"
        now="09:00"
        defaultValue={{ start: '09:00', end: '17:00' }}
      >
        <TimeRangePicker.Control aria-label="Shift">
          <TimeRangePicker.Input type="start" />
          <TimeRangePicker.Separator>–</TimeRangePicker.Separator>
          <TimeRangePicker.Input type="end" />
          <TimeRangePicker.Clear />
          <TimeRangePicker.Trigger>Open</TimeRangePicker.Trigger>
        </TimeRangePicker.Control>
        <TimeRangePicker.Portal>
          <TimeRangePicker.Positioner>
            <TimeRangePicker.Popup>
              <TimeRangePicker.List step={3600} />
              <TimeRangePicker.Close>Close</TimeRangePicker.Close>
            </TimeRangePicker.Popup>
          </TimeRangePicker.Positioner>
        </TimeRangePicker.Portal>
      </TimeRangePicker.Root>
    ),
  },
  YearPicker: {
    covers: ['year-picker'],
    render: (props) => (
      <YearPicker.Root defaultOpen={props.open} name="year" today="2026-11-07" defaultValue="2026">
        <YearPicker.Control aria-label="Year">
          <YearPicker.Input />
          <YearPicker.Clear />
          <YearPicker.Trigger>Open</YearPicker.Trigger>
        </YearPicker.Control>
        <YearPicker.Portal>
          <YearPicker.Positioner>
            <YearPicker.Popup>
              <YearPicker.Calendar>
                <YearCalendarParts parts={YearCalendar} />
              </YearPicker.Calendar>
              <YearPicker.Close>Close</YearPicker.Close>
            </YearPicker.Popup>
          </YearPicker.Positioner>
        </YearPicker.Portal>
      </YearPicker.Root>
    ),
  },
  YearRangePicker: {
    covers: ['year-range-picker'],
    render: (props) => (
      <YearRangePicker.Root
        defaultOpen={props.open}
        name="years"
        today="2026-11-07"
        defaultValue={{ start: '2024', end: '2028' }}
      >
        <YearRangePicker.Control aria-label="Years">
          <YearRangePicker.Input type="start" />
          <YearRangePicker.Separator>–</YearRangePicker.Separator>
          <YearRangePicker.Input type="end" />
          <YearRangePicker.Clear />
          <YearRangePicker.Trigger>Open</YearRangePicker.Trigger>
        </YearRangePicker.Control>
        <YearRangePicker.Portal>
          <YearRangePicker.Positioner>
            <YearRangePicker.Popup>
              <YearRangePicker.Calendar>
                <YearCalendarParts parts={YearCalendar} />
              </YearRangePicker.Calendar>
              <YearRangePicker.Close>Close</YearRangePicker.Close>
            </YearRangePicker.Popup>
          </YearRangePicker.Positioner>
        </YearRangePicker.Portal>
      </YearRangePicker.Root>
    ),
  },
  DateTimeField: {
    covers: ['date-time-field'],
    render: () => (
      <DateTimeField.Root aria-label="Meeting" name="meeting" defaultValue="2026-11-07T14:30">
        <DateTimeField.Input />
        <DateTimeField.Clear />
      </DateTimeField.Root>
    ),
  },
  Pagination: {
    covers: ['pagination'],
    render: () => (
      <Pagination.Root totalPages={20} itemCount={400} defaultPageSize={20} defaultValue={8}>
        <Pagination.First />
        <Pagination.Previous />
        <Pagination.Collection>
          {(entry) =>
            entry.type === 'page' ? (
              <Pagination.Item value={entry.value}>{entry.value}</Pagination.Item>
            ) : (
              <Pagination.Ellipsis />
            )
          }
        </Pagination.Collection>
        <Pagination.Next />
        <Pagination.Last />
        <Pagination.Value />
        <Pagination.PageSize />
        <Pagination.Status />
      </Pagination.Root>
    ),
  },
  Carousel: {
    covers: ['carousel'],
    render: () => (
      <Carousel.Root aria-label="Featured" defaultValue={1} autoplay>
        <Carousel.AutoplayControl />
        <Carousel.Previous />
        <Carousel.Next />
        <Carousel.Viewport renderBeforeHydration>
          <For each={['One', 'Two', 'Three']}>
            {(text) => <Carousel.Slide>{text}</Carousel.Slide>}
          </For>
        </Carousel.Viewport>
        <Carousel.TabList>
          {(_page: Carousel.TabList.Page, index: number) => <Carousel.Tab page={index} />}
        </Carousel.TabList>
        <Carousel.Value />
      </Carousel.Root>
    ),
  },
  ColorPicker: {
    covers: ['color-picker'],
    render: (props) => (
      <Field.Root name="background">
        <Field.Label>Background</Field.Label>
        <ColorPicker.Root defaultOpen={props.open} defaultValue="#6699cc">
          <ColorPicker.Trigger>
            <ColorPicker.Swatch />
          </ColorPicker.Trigger>
          <ColorPicker.Portal>
            <ColorPicker.Positioner>
              <ColorPicker.Popup>
                <ColorPicker.Area>
                  <ColorPicker.AreaThumb />
                </ColorPicker.Area>
                <ColorPicker.ChannelSlider channel="hue">
                  <ColorPicker.ChannelSliderThumb />
                </ColorPicker.ChannelSlider>
                <ColorPicker.ChannelSlider channel="alpha">
                  <ColorPicker.ChannelSliderThumb />
                </ColorPicker.ChannelSlider>
                <ColorPicker.Wheel>
                  <ColorPicker.WheelThumb />
                </ColorPicker.Wheel>
                <ColorPicker.Input />
                <ColorPicker.ChannelInput channel="red" />
                <ColorPicker.Value />
                <ColorPicker.EyeDropper />
                <ColorSwatchPicker.Root aria-label="Presets">
                  <ColorSwatchPicker.Item value="#ff0000" />
                  <ColorSwatchPicker.Item value="#6699cc" />
                </ColorSwatchPicker.Root>
                <ColorPicker.Close>Done</ColorPicker.Close>
              </ColorPicker.Popup>
            </ColorPicker.Positioner>
          </ColorPicker.Portal>
        </ColorPicker.Root>
      </Field.Root>
    ),
  },
  ColorSwatch: {
    covers: ['color-swatch'],
    render: () => <ColorSwatch.Root color="#6699cc80" />,
  },
  ColorSwatchPicker: {
    covers: ['color-swatch-picker'],
    render: () => (
      <ColorSwatchPicker.Root aria-label="Presets" name="preset" defaultValue="#00ff00">
        <For each={['#ff0000', '#00ff00', '#0000ff']}>
          {(color) => <ColorSwatchPicker.Item value={color} />}
        </For>
      </ColorSwatchPicker.Root>
    ),
  },
  Rating: {
    covers: ['rating'],
    render: () => (
      <Field.Root name="score">
        <Field.Label>Score</Field.Label>
        <Rating.Root defaultValue={2.5} step={0.5} allowClear>
          <For each={[1, 2, 3, 4, 5]}>{(star) => <Rating.Item value={star}>*</Rating.Item>}</For>
          <Rating.Value />
          <Rating.Clear />
        </Rating.Root>
      </Field.Root>
    ),
  },
  FileUpload: {
    covers: ['file-upload'],
    render: () => (
      <Field.Root name="files">
        <Field.Label>Attachments</Field.Label>
        <FileUpload.Root
          multiple
          defaultValue={[new File(['%PDF'], 'report.pdf', { type: 'application/pdf' })]}
        >
          <FileUpload.Dropzone>
            Drag files here
            <FileUpload.Trigger>Browse</FileUpload.Trigger>
          </FileUpload.Dropzone>
          <FileUpload.List>
            {(file: File) => (
              <FileUpload.Item file={file} status="done">
                <FileUpload.ItemPreview />
                <FileUpload.ItemName />
                <FileUpload.ItemSize />
                <FileUpload.ItemRemove />
              </FileUpload.Item>
            )}
          </FileUpload.List>
          <FileUpload.List rejected>
            {(file: File) => (
              <FileUpload.Item file={file}>
                <FileUpload.ItemName />
                <FileUpload.ItemError />
                <FileUpload.ItemRemove />
              </FileUpload.Item>
            )}
          </FileUpload.List>
          <FileUpload.Clear>Clear</FileUpload.Clear>
        </FileUpload.Root>
      </Field.Root>
    ),
  },
  JsonTreeView: {
    covers: ['json-tree-view'],
    render: () => (
      <JsonTreeView.Root value={{ name: 'Ada', tags: ['math', 'logic'] }} aria-label="Response">
        {(node) => (
          <JsonTreeView.Item node={node}>
            <JsonTreeView.ItemContent>
              <JsonTreeView.ItemToggle />
              <JsonTreeView.Key />
              {node.key !== null && ': '}
              <JsonTreeView.Value /> <JsonTreeView.Count />
            </JsonTreeView.ItemContent>
            <JsonTreeView.Group />
          </JsonTreeView.Item>
        )}
      </JsonTreeView.Root>
    ),
  },
  Tree: {
    covers: ['tree'],
    render: () => (
      <Field.Root name="file">
        <Field.Label>Files</Field.Label>
        <Tree.Root defaultValue="intro" defaultExpanded={['docs']}>
          <Tree.Item value="docs">
            <Tree.ItemContent>
              <Tree.ItemToggle />
              <Tree.ItemText>Docs</Tree.ItemText>
            </Tree.ItemContent>
            <Tree.Group>
              <Tree.Item value="intro">
                <Tree.ItemContent>
                  <Tree.ItemToggle keepMounted />
                  <Tree.ItemIndicator />
                  <Tree.ItemText>Intro.md</Tree.ItemText>
                </Tree.ItemContent>
              </Tree.Item>
            </Tree.Group>
          </Tree.Item>
          <Tree.Item value="readme">
            <Tree.ItemContent>
              <Tree.ItemText>Readme.md</Tree.ItemText>
            </Tree.ItemContent>
          </Tree.Item>
          <Tree.Empty>No files</Tree.Empty>
        </Tree.Root>
      </Field.Root>
    ),
  },
  TreeSelect: {
    covers: ['tree-select'],
    render: (props) => (
      <TreeSelect.Root
        defaultOpen={props.open}
        name="file"
        defaultValue="intro"
        defaultExpanded={['docs']}
        items={['docs', 'readme']}
        getItemChildren={(item: string) => (item === 'docs' ? ['intro'] : undefined)}
        itemToStringLabel={(item: string) =>
          ({ docs: 'Docs', intro: 'Intro.md', readme: 'Readme.md' })[item] ?? item
        }
      >
        <TreeSelect.Trigger aria-label="File">
          <TreeSelect.Value placeholder="Pick a file" />
          <TreeSelect.Icon />
        </TreeSelect.Trigger>
        <TreeSelect.Clear />
        <TreeSelect.Portal>
          <TreeSelect.Positioner sideOffset={8}>
            <TreeSelect.Popup>
              <TreeSelect.Input aria-label="Filter" />
              <TreeSelect.Tree aria-label="Files">
                <TreeSelect.Item value="docs">
                  <TreeSelect.ItemContent>
                    <TreeSelect.ItemToggle />
                    <TreeSelect.ItemText>Docs</TreeSelect.ItemText>
                  </TreeSelect.ItemContent>
                  <TreeSelect.Group>
                    <TreeSelect.Item value="intro">
                      <TreeSelect.ItemContent>
                        <TreeSelect.ItemIndicator />
                        <TreeSelect.ItemText>Intro.md</TreeSelect.ItemText>
                      </TreeSelect.ItemContent>
                    </TreeSelect.Item>
                  </TreeSelect.Group>
                </TreeSelect.Item>
                <TreeSelect.Item value="readme">
                  <TreeSelect.ItemContent>
                    <TreeSelect.ItemText>Readme.md</TreeSelect.ItemText>
                  </TreeSelect.ItemContent>
                </TreeSelect.Item>
              </TreeSelect.Tree>
              <TreeSelect.Empty>No files</TreeSelect.Empty>
              <TreeSelect.Status />
              <TreeSelect.Arrow />
            </TreeSelect.Popup>
          </TreeSelect.Positioner>
        </TreeSelect.Portal>
      </TreeSelect.Root>
    ),
  },
  Cascader: {
    covers: ['cascader'],
    render: (props) => (
      <Field.Root name="city">
        <Cascader.Root
          defaultOpen={props.open}
          defaultValue="tokyo"
          items={['asia', 'europe']}
          getItemChildren={(item: string) =>
            ({ asia: ['japan'], japan: ['tokyo', 'osaka'], europe: ['paris'] })[item]
          }
          itemToStringLabel={(item: string) => item[0].toUpperCase() + item.slice(1)}
        >
          <Cascader.Label>City</Cascader.Label>
          <Cascader.Trigger>
            <Cascader.Value placeholder="Pick a city" />
            <Cascader.Icon />
          </Cascader.Trigger>
          <Cascader.Clear />
          <Cascader.Portal>
            <Cascader.Positioner sideOffset={8}>
              <Cascader.Popup>
                <Cascader.Input aria-label="Search" />
                <Cascader.Columns>
                  {(column) => (
                    <Cascader.Column column={column}>
                      {(item: string) => (
                        <Cascader.Item value={item}>
                          <Cascader.ItemIndicator />
                          <Cascader.ItemText />
                          <Cascader.ItemIcon />
                        </Cascader.Item>
                      )}
                    </Cascader.Column>
                  )}
                </Cascader.Columns>
                <Cascader.Empty>No places</Cascader.Empty>
                <Cascader.Status />
                <Cascader.Arrow />
              </Cascader.Popup>
            </Cascader.Positioner>
          </Cascader.Portal>
        </Cascader.Root>
      </Field.Root>
    ),
  },
  Clipboard: {
    covers: ['clipboard'],
    render: () => (
      <Clipboard.Root value="https://example.com/r/42">
        <Clipboard.Label>Share link</Clipboard.Label>
        <Clipboard.Input />
        <Clipboard.Value />
        <Clipboard.Trigger>
          Copy link
          <Clipboard.Indicator>
            <svg viewBox="0 0 10 10" />
          </Clipboard.Indicator>
        </Clipboard.Trigger>
      </Clipboard.Root>
    ),
  },
  DataTable: {
    covers: ['data-table'],
    render: () => (
      <DataTable.Root
        grid
        selectable
        multiple
        defaultValue={['ada']}
        defaultSort={{ column: 'name', direction: 'ascending' }}
      >
        <DataTable.Caption>Members</DataTable.Caption>
        <DataTable.Header>
          <DataTable.Row>
            <DataTable.ColumnHeader>
              <DataTable.SelectAllCheckbox>
                <DataTable.CheckboxIndicator />
              </DataTable.SelectAllCheckbox>
            </DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="name">
              <DataTable.SortTrigger>Name</DataTable.SortTrigger>
              <DataTable.SortIndicator />
            </DataTable.ColumnHeader>
            <DataTable.ColumnHeader>Role</DataTable.ColumnHeader>
          </DataTable.Row>
        </DataTable.Header>
        <DataTable.Body>
          <DataTable.Row value="ada">
            <DataTable.Cell>
              <DataTable.RowCheckbox>
                <DataTable.CheckboxIndicator />
              </DataTable.RowCheckbox>
            </DataTable.Cell>
            <DataTable.RowHeader>Ada Lovelace</DataTable.RowHeader>
            <DataTable.Cell>Engineer</DataTable.Cell>
          </DataTable.Row>
          <DataTable.Row value="grace" disabled>
            <DataTable.Cell>
              <DataTable.RowCheckbox>
                <DataTable.CheckboxIndicator keepMounted />
              </DataTable.RowCheckbox>
            </DataTable.Cell>
            <DataTable.RowHeader>Grace Hopper</DataTable.RowHeader>
            <DataTable.Cell>Admiral</DataTable.Cell>
          </DataTable.Row>
          <DataTable.Empty>
            <DataTable.Cell colspan={3}>No members</DataTable.Cell>
          </DataTable.Empty>
        </DataTable.Body>
        <DataTable.Footer>
          <DataTable.Row>
            <DataTable.Cell>2</DataTable.Cell>
            <DataTable.Cell>members</DataTable.Cell>
            <DataTable.Cell />
          </DataTable.Row>
        </DataTable.Footer>
      </DataTable.Root>
    ),
  },
  Treegrid: {
    covers: ['treegrid'],
    render: () => (
      <Treegrid.Root
        selectable
        multiple
        cascade
        columnCount={2}
        items={[{ name: 'src', children: [{ name: 'index.ts' }] }, { name: 'README.md' }]}
        getItemChildren={(item: { children?: unknown[] }) => item.children as never}
        itemToStringValue={(item: { name: string }) => item.name}
        defaultExpanded={[]}
        defaultSort={{ column: 'name', direction: 'ascending' }}
      >
        <Treegrid.Caption>Files</Treegrid.Caption>
        <Treegrid.Header>
          <Treegrid.Row>
            <Treegrid.ColumnHeader column="name" columnIndex={0}>
              <Treegrid.SelectAllCheckbox>
                <Treegrid.CheckboxIndicator />
              </Treegrid.SelectAllCheckbox>
              <Treegrid.SortTrigger>Name</Treegrid.SortTrigger>
              <Treegrid.SortIndicator />
            </Treegrid.ColumnHeader>
            <Treegrid.ColumnHeader columnIndex={1}>Size</Treegrid.ColumnHeader>
          </Treegrid.Row>
        </Treegrid.Header>
        <Treegrid.Body>
          {(row: { value: { name: string } }) => (
            <Treegrid.Row row={row as never}>
              <Treegrid.RowHeader columnIndex={0}>
                <Treegrid.RowToggle />
                <Treegrid.RowCheckbox>
                  <Treegrid.CheckboxIndicator />
                </Treegrid.RowCheckbox>
                {row.value.name}
              </Treegrid.RowHeader>
              <Treegrid.Cell columnIndex={1}>1 KB</Treegrid.Cell>
            </Treegrid.Row>
          )}
          <Treegrid.Empty>
            <Treegrid.Cell colspan={2} columnIndex={0}>
              No files
            </Treegrid.Cell>
          </Treegrid.Empty>
        </Treegrid.Body>
        <Treegrid.Footer>
          <Treegrid.Row>
            <Treegrid.Cell columnIndex={0}>2</Treegrid.Cell>
            <Treegrid.Cell columnIndex={1}>files</Treegrid.Cell>
          </Treegrid.Row>
        </Treegrid.Footer>
      </Treegrid.Root>
    ),
  },
  Stepper: {
    covers: ['stepper'],
    render: () => (
      <>
        <Stepper.Root defaultValue="shipping">
          <Stepper.List aria-label="Checkout">
            <Stepper.Item value="address">
              <Stepper.Trigger>
                <Stepper.Indicator />
                <Stepper.Title>Address</Stepper.Title>
                <Stepper.Description>Where to send it</Stepper.Description>
              </Stepper.Trigger>
              <Stepper.Separator />
              <Stepper.Panel value="address">Address details</Stepper.Panel>
            </Stepper.Item>
            <Stepper.Item value="shipping" optional>
              <Stepper.Trigger>
                <Stepper.Indicator />
                <Stepper.Title>Shipping</Stepper.Title>
              </Stepper.Trigger>
              <Stepper.Panel value="shipping" keepMounted={false}>
                Shipping details
              </Stepper.Panel>
            </Stepper.Item>
          </Stepper.List>
          <Stepper.Previous>Back</Stepper.Previous>
          <Stepper.Next>Continue</Stepper.Next>
          <Stepper.Value />
        </Stepper.Root>
        <Stepper.Root pattern="tabs" defaultValue="payment" orientation="vertical">
          <Stepper.List aria-label="Payment">
            <Stepper.Item value="payment">
              <Stepper.Trigger>
                <Stepper.Title>Payment</Stepper.Title>
              </Stepper.Trigger>
            </Stepper.Item>
            <Stepper.Item value="review" disabled>
              <Stepper.Trigger>
                <Stepper.Title>Review</Stepper.Title>
              </Stepper.Trigger>
            </Stepper.Item>
          </Stepper.List>
          <Stepper.Panel value="payment">Payment details</Stepper.Panel>
          <Stepper.Panel value="review">Review details</Stepper.Panel>
        </Stepper.Root>
      </>
    ),
  },
  Editable: {
    covers: ['editable'],
    render: () => (
      <>
        <Field.Root>
          <Field.Label>Display name</Field.Label>
          <Editable.Root name="display-name" defaultValue="Jane Doe" required>
            <Editable.Preview />
            <Editable.Input />
            <Editable.EditTrigger>Edit</Editable.EditTrigger>
            <Editable.SubmitTrigger>Save</Editable.SubmitTrigger>
            <Editable.CancelTrigger>Cancel</Editable.CancelTrigger>
          </Editable.Root>
        </Field.Root>
        <Editable.Root defaultValue="" placeholder="Add a nickname" defaultEditing>
          <Editable.Preview />
          <Editable.Input aria-label="Nickname" />
          <Editable.SubmitTrigger>Save</Editable.SubmitTrigger>
        </Editable.Root>
      </>
    ),
  },
  TagsInput: {
    covers: ['tags-input'],
    render: () => (
      <TagsInput.Root name="topics" defaultValue={['react', 'vue']} defaultInputValue="sv" editable>
        <TagsInput.List aria-label="Topics">
          <For each={['react', 'vue']}>
            {(topic) => (
              <TagsInput.Tag value={topic} disabled={topic === 'react'}>
                <TagsInput.TagContent>
                  <TagsInput.TagText />
                  <TagsInput.TagEditInput />
                  <TagsInput.TagRemove>x</TagsInput.TagRemove>
                </TagsInput.TagContent>
              </TagsInput.Tag>
            )}
          </For>
        </TagsInput.List>
        <TagsInput.Input />
        <TagsInput.Clear aria-label="Clear all" />
      </TagsInput.Root>
    ),
  },
  TagGroup: {
    covers: ['tag-group'],
    render: () => (
      <TagGroup.Root
        aria-label="Filters"
        selectable
        multiple
        defaultValue={['bug']}
        onRemove={() => {}}
      >
        <For each={['open', 'bug']}>
          {(filter) => (
            <TagGroup.Tag value={filter} disabled={filter === 'open'}>
              <TagGroup.TagContent>
                <TagGroup.TagText>{filter}</TagGroup.TagText>
                <TagGroup.TagRemove>x</TagGroup.TagRemove>
              </TagGroup.TagContent>
            </TagGroup.Tag>
          )}
        </For>
        <TagGroup.Empty>No filters</TagGroup.Empty>
      </TagGroup.Root>
    ),
  },
  EmojiPicker: {
    covers: ['emoji-picker'],
    render: () => (
      <EmojiPicker.Root data={emojiFixture} emojiVersion={15} columns={5} virtualized={false}>
        <EmojiPicker.Search />
        <EmojiPicker.Viewport>
          <EmojiPicker.Empty>No results</EmojiPicker.Empty>
          <EmojiPicker.List />
        </EmojiPicker.Viewport>
        <EmojiPicker.SkinTone>
          <EmojiPicker.SkinToneItem value="none" />
          <EmojiPicker.SkinToneItem value="dark" />
        </EmojiPicker.SkinTone>
      </EmojiPicker.Root>
    ),
  },
  GridList: {
    covers: ['grid-list'],
    render: () => (
      <GridList.Root aria-label="Files" selectable multiple defaultValue={['report']} allowMove>
        <GridList.Group>
          <GridList.GroupLabel>Documents</GridList.GroupLabel>
          <GridList.Item value="report">
            <GridList.ItemContent>
              <GridList.ItemIndicator />
              <GridList.ItemHandle />
              <GridList.ItemText>Report.pdf</GridList.ItemText>
              <GridList.ItemDescription>2 MB, edited today</GridList.ItemDescription>
              <button type="button">Share</button>
            </GridList.ItemContent>
          </GridList.Item>
          <GridList.Item value="notes" disabled>
            <GridList.ItemContent>
              <GridList.ItemIndicator keepMounted />
              <GridList.ItemText>Notes.txt</GridList.ItemText>
            </GridList.ItemContent>
          </GridList.Item>
        </GridList.Group>
        <GridList.Empty>No files</GridList.Empty>
      </GridList.Root>
    ),
  },
  RatingDisplay: {
    covers: ['rating-display'],
    render: () => (
      <RatingDisplay.Root value={4.3}>
        <For each={[1, 2, 3, 4, 5]}>{(star) => <RatingDisplay.Item index={star} />}</For>
      </RatingDisplay.Root>
    ),
  },
  Virtualizer: {
    covers: ['virtualizer'],
    render: () => (
      <Listbox.Root aria-label="Fruits" items={['apple', 'banana', 'cherry']}>
        <Virtualizer itemHeight={32} style={{ height: '96px' }}>
          {(value: string) => <Listbox.Item value={value}>{value}</Listbox.Item>}
        </Virtualizer>
      </Listbox.Root>
    ),
  },
  Listbox: {
    covers: ['listbox'],
    render: () => (
      <Listbox.Root aria-label="Fruits" name="fruit" defaultValue="banana">
        <Listbox.Group>
          <Listbox.GroupLabel>Fruit</Listbox.GroupLabel>
          <Listbox.Item value="apple">
            <Listbox.ItemText>Apple</Listbox.ItemText>
            <Listbox.ItemIndicator />
          </Listbox.Item>
          <Listbox.Item value="banana">
            <Listbox.ItemText>Banana</Listbox.ItemText>
            <Listbox.ItemIndicator />
          </Listbox.Item>
        </Listbox.Group>
        <Listbox.Separator />
        <Listbox.Item value="cherry" disabled>
          Cherry
        </Listbox.Item>
        <Listbox.Empty>No fruit</Listbox.Empty>
      </Listbox.Root>
    ),
  },
  Toggle: {
    covers: ['toggle'],
    render: () => (
      <Toggle aria-label="Favorite" defaultPressed>
        Star
      </Toggle>
    ),
  },
  ToggleGroup: {
    covers: ['toggle-group'],
    render: () => (
      <ToggleGroup defaultValue={['left']}>
        <Toggle value="left">Left</Toggle>
        <Toggle value="center">Center</Toggle>
        <Toggle value="right">Right</Toggle>
      </ToggleGroup>
    ),
  },
  Toolbar: {
    covers: ['toolbar'],
    render: () => (
      <Toolbar.Root>
        <Toolbar.Group>
          <Toolbar.Button>Bold</Toolbar.Button>
          <Toolbar.Button>Italic</Toolbar.Button>
        </Toolbar.Group>
        <Toolbar.Separator />
        <Toolbar.Link href="#edited">Edited 51m ago</Toolbar.Link>
        <Toolbar.Input defaultValue="Search" />
      </Toolbar.Root>
    ),
  },
  Tooltip: {
    covers: ['tooltip'],
    render: (props) => (
      <Tooltip.Provider>
        <Tooltip.Root defaultOpen={props.open}>
          <Tooltip.Trigger>Bold</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner sideOffset={8}>
              <Tooltip.Popup>
                <Tooltip.Arrow />
                Make the text bold
              </Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      </Tooltip.Provider>
    ),
  },
  UseMediaQuery: {
    covers: ['unstable-use-media-query'],
    render: () => <MediaQuery />,
  },
  ColorMode: {
    covers: ['color-mode'],
    render: () => <ColorModeText />,
  },
  UseRender: {
    covers: ['use-render'],
    render: () => <Rendered />,
  },
}
