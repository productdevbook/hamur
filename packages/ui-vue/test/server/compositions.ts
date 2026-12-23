/**
 * The basic composition of every ported part, as upstream's hero demos put them together, for the
 * server rendering tests. Popups appear twice: closed, and open from the first render
 * (`defaultOpen`), which is what puts a portal in the server markup.
 */
import { defineComponent, h } from 'vue'
import type { VNode } from 'vue'
import { Accordion } from '../../src/accordion'
import { AlertDialog } from '../../src/alert-dialog'
import { AngleSlider } from '../../src/angle-slider'
import { Autocomplete } from '../../src/autocomplete'
import { Avatar } from '../../src/avatar'
import { Breadcrumb } from '../../src/breadcrumb'
import { Button } from '../../src/button'
import { Calendar } from '../../src/calendar'
import { Carousel } from '../../src/carousel'
import { Cascader } from '../../src/cascader'
import { Checkbox } from '../../src/checkbox'
import { CheckboxGroup } from '../../src/checkbox-group'
import { Clipboard } from '../../src/clipboard'
import { Collapsible } from '../../src/collapsible'
import { ColorPicker } from '../../src/color-picker'
import { ColorSwatch } from '../../src/color-swatch'
import { ColorSwatchPicker } from '../../src/color-swatch-picker'
import { Combobox } from '../../src/combobox'
// `src/composite.ts` is the internal composite; the component is the folder.
import { Composite } from '../../src/composite/index'
import { ContextMenu } from '../../src/context-menu'
import { CSPProvider } from '../../src/csp-provider'
import { createColorMode, useColorMode } from '../../src/color-mode'
import { CurrencyInput } from '../../src/currency-input'
import { DataTable } from '../../src/data-table'
import { Treegrid } from '../../src/treegrid'
import { DateField } from '../../src/date-field'
import { DatePicker } from '../../src/date-picker'
import { DateRangePicker } from '../../src/date-range-picker'
import { DateTimeField } from '../../src/date-time-field'
import { Editable } from '../../src/editable'
import { Dialog } from '../../src/dialog'
import { DirectionProvider } from '../../src/direction-provider'
import { DurationField } from '../../src/duration-field'
import { Drawer } from '../../src/drawer'
import { Field } from '../../src/field'
import { FileUpload } from '../../src/file-upload'
import { Fieldset } from '../../src/fieldset'
import { FocusTrap } from '../../src/focus-trap'
import { Form } from '../../src/form'
import { EmojiPicker } from '../../src/emoji-picker'
import { GridList } from '../../src/grid-list'
import { emojiFixture } from '../../../ui-core/test/emoji-picker-fixture'
import { ImageCropper } from '../../src/image-cropper'
import { InfiniteScroll } from '../../src/infinite-scroll'
import { Input } from '../../src/input'
import { JsonTreeView } from '../../src/json-tree-view'
import { Menu } from '../../src/menu'
import { Menubar } from '../../src/menubar'
import { Meter } from '../../src/meter'
import { Marquee } from '../../src/marquee'
import { MaskedInput } from '../../src/masked-input'
import { MediaPlayer } from '../../src/media-player'
import { MentionInput } from '../../src/mention-input'
import { TokenField } from '../../src/token-field'
import { MonthCalendar } from '../../src/month-calendar'
import { MonthField } from '../../src/month-field'
import { MonthPicker } from '../../src/month-picker'
import { Sidebar } from '../../src/sidebar'
import { Lightbox } from '../../src/lightbox'
import { CalendarHeatmap } from '../../src/calendar-heatmap'
import { TimePicker } from '../../src/time-picker'
import { TimeRangePicker } from '../../src/time-range-picker'
import { MonthRangeCalendar } from '../../src/month-range-calendar'
import { MonthRangePicker } from '../../src/month-range-picker'
import { MeterGroup } from '../../src/meter-group'
import { NavigationMenu } from '../../src/navigation-menu'
import { NumberField } from '../../src/number-field'
import { OTPField } from '../../src/otp-field'
import { OverflowList } from '../../src/overflow-list'
import { Pagination } from '../../src/pagination'
import { PasswordInput } from '../../src/password-input'
import { Popover } from '../../src/popover'
import { Presence } from '../../src/presence'
import { PreviewCard } from '../../src/preview-card'
import { Progress } from '../../src/progress'
import { ProgressGroup } from '../../src/progress-group'
import { QrCode } from '../../src/qr-code'
import { AgentAvatar } from '../../src/agent-avatar'
import { Radio } from '../../src/radio'
import { Listbox } from '../../src/listbox'
import { RadioGroup } from '../../src/radio-group'
import { RangeCalendar } from '../../src/range-calendar'
import { Rating } from '../../src/rating'
import { RatingDisplay } from '../../src/rating-display'
import { Scheduler } from '../../src/scheduler'
import { ScrollArea } from '../../src/scroll-area'
import { SearchField } from '../../src/search-field'
import { SegmentGroup } from '../../src/segment-group'
import { Select } from '../../src/select'
import { Separator } from '../../src/separator'
import { SignaturePad } from '../../src/signature-pad'
import { SkipNavLink } from '../../src/skip-nav-link'
import { Sticky } from '../../src/sticky'
import { SaveBar } from '../../src/save-bar'
import { Header } from '../../src/header'
import { DrillDownMenu } from '../../src/drill-down-menu'
import { LoadingOverlay } from '../../src/loading-overlay'
import { Repeater } from '../../src/repeater'
import { SearchHighlight } from '../../src/search-highlight'
import { RollingNumber } from '../../src/rolling-number'
import { Stories } from '../../src/stories'
import { ZoomableView } from '../../src/zoomable-view'
import { LiveAnnouncer } from '../../src/live-announcer'
import { Slider } from '../../src/slider'
import { SortableList } from '../../src/sortable-list'
import { Splitter } from '../../src/splitter'
import { Stepper } from '../../src/stepper'
import { Switch } from '../../src/switch'
import { Tabs } from '../../src/tabs'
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
import { Citation } from '../../src/citation'
import { PaymentCard } from '../../src/payment-card'
import { CameraCapture } from '../../src/camera-capture'
import { AnnouncementBanner } from '../../src/announcement-banner'
import { SwipeActions } from '../../src/swipe-actions'
import { SectionNav } from '../../src/section-nav'
import { Log } from '../../src/log'
import { ReasoningDisclosure } from '../../src/reasoning-disclosure'
import { LinkCard } from '../../src/link-card'
import { WheelPicker } from '../../src/wheel-picker'
import { AnimatedImage } from '../../src/animated-image'
import { ListDetail } from '../../src/list-detail'
import { TableOfContents } from '../../src/table-of-contents'
import { PhoneInput } from '../../src/phone-input'
import { metadata as phoneMetadata } from '../../../ui-core/test/phone-input-fixture'
import { TimeField } from '../../src/time-field'
import { Toast } from '../../src/toast'
import { Toggle } from '../../src/toggle'
import { ToggleGroup } from '../../src/toggle-group'
import { Toolbar } from '../../src/toolbar'
import { Tooltip } from '../../src/tooltip'
import { TransferList } from '../../src/transfer-list'
import { Tour } from '../../src/tour'
import { YearCalendar } from '../../src/year-calendar'
import { YearField } from '../../src/year-field'
import { YearPicker } from '../../src/year-picker'
import { YearRangeCalendar } from '../../src/year-range-calendar'
import { YearRangePicker } from '../../src/year-range-picker'
// `src/tree.ts` is the floating tree; the component is the folder.
import { Tree } from '../../src/tree/index'
import { TreeSelect } from '../../src/tree-select'
import { TruncatedText } from '../../src/truncated-text'
import { VisuallyHidden } from '../../src/visually-hidden'
import { WeekCalendar } from '../../src/week-calendar'
import type { WeekCalendarGridData } from '../../src/week-calendar'
import type { CalendarHeatmapLayout } from '../../src/calendar-heatmap'
import { AvailabilityGrid } from '../../src/availability-grid'
import type { AvailabilityGridLayout } from '@hamur/ui-core'
import { WeekPicker } from '../../src/week-picker'

export interface Composition {
  name: string
  render(): VNode | VNode[]
}

const colorMode = createColorMode({ storageKey: null, darkClass: null })

const ColorModeText = defineComponent(() => {
  const { preference, mode } = useColorMode(colorMode, { serverPreference: 'dark' })
  return () => h('span', `${preference.value} ${mode.value}`)
})

const FRUITS = ['Apple', 'Banana', 'Cherry']
const TOKENS = [
  { type: 'text' as const, text: 'Ask ' },
  { type: 'token' as const, text: '@Alice' },
]

function weekGrid() {
  return h(WeekCalendar.Grid, null, {
    default: (grid: WeekCalendarGridData) => [
      h(WeekCalendar.GridHeader, null, () =>
        h(WeekCalendar.GridRow, null, () => [
          h(WeekCalendar.WeekNumberHeaderCell, null, () => 'Wk'),
          ...grid.weekdays.map((weekday) =>
            h(WeekCalendar.HeaderCell, { key: weekday.index, weekday: weekday.index }),
          ),
        ]),
      ),
      h(WeekCalendar.GridBody, null, () =>
        grid.weeks.map(({ week, days }) =>
          h(WeekCalendar.Row, { key: week.start, value: week.start }, () => [
            h(WeekCalendar.WeekNumber),
            ...days.map((day) =>
              h(WeekCalendar.Cell, { key: day.date, date: day.date }, () => h(WeekCalendar.Day)),
            ),
          ]),
        ),
      ),
    ],
  })
}

function calendarParts(C: typeof Calendar) {
  return [
    h(C.PrevButton),
    h(C.Heading),
    h(C.NextButton),
    h(C.Grid, null, (grid: any) => [
      h(C.GridHeader, null, () =>
        h(C.GridRow, null, () =>
          grid.weekdays.map((weekday: any) =>
            h(C.HeaderCell, { key: weekday.index, weekday: weekday.index }),
          ),
        ),
      ),
      h(C.GridBody, null, () =>
        grid.weeks.map((week: any, index: number) =>
          h(C.GridRow, { key: index }, () =>
            week.map((day: any) => h(C.Cell, { key: day.date, date: day.date }, () => h(C.Day))),
          ),
        ),
      ),
    ]),
  ]
}

function monthGrid(C: typeof MonthCalendar) {
  return h(C.MonthGrid, null, (grid: any) =>
    h(C.GridBody, null, () =>
      grid.rows.map((row: any, index: number) =>
        h(C.GridRow, { key: index }, () =>
          row.map((cell: any) =>
            h(C.Cell, { key: cell.month, month: cell.month }, () => h(C.Month)),
          ),
        ),
      ),
    ),
  )
}

function monthParts(C: typeof MonthCalendar) {
  return [
    h(C.PrevButton),
    h(C.Heading),
    h(C.ViewTrigger),
    h(C.NextButton),
    monthGrid(C),
    yearGrid(C),
  ]
}

function yearGrid(C: typeof YearCalendar) {
  return h(C.YearGrid, null, (grid: any) =>
    h(C.GridBody, null, () =>
      grid.rows.map((row: any, index: number) =>
        h(C.GridRow, { key: index }, () =>
          row.map((cell: any) => h(C.Cell, { key: cell.year, year: cell.year }, () => h(C.Year))),
        ),
      ),
    ),
  )
}

function yearParts(C: typeof YearCalendar) {
  return [h(C.PrevButton), h(C.Heading), h(C.NextButton), yearGrid(C)]
}

function unitPicker(P: typeof MonthPicker, render: () => any, value: unknown) {
  return h(
    P.Root,
    { today: '2026-11-07', defaultValue: value, name: 'period', defaultOpen: true },
    () => [
      h(P.Control, { 'aria-label': 'Period' }, () => [
        h(P.Input),
        h(P.Clear),
        h(P.Trigger, null, () => 'Open'),
      ]),
      h(P.Portal, null, () =>
        h(P.Positioner, null, () =>
          h(P.Popup, null, () => [h(P.Calendar, null, render), h(P.Close, null, () => 'Close')]),
        ),
      ),
    ],
  )
}

function unitRangePicker(P: typeof MonthRangePicker, render: () => any, value: unknown) {
  return h(
    P.Root,
    { today: '2026-11-07', defaultValue: value, name: 'period', defaultOpen: true },
    () => [
      h(P.Control, { 'aria-label': 'Period' }, () => [
        h(P.Input, { type: 'start' }),
        h(P.Separator, null, () => '–'),
        h(P.Input, { type: 'end' }),
        h(P.Clear),
        h(P.Trigger, null, () => 'Open'),
      ]),
      h(P.Portal, null, () =>
        h(P.Positioner, null, () => h(P.Popup, null, () => h(P.Calendar, null, render))),
      ),
    ],
  )
}

function menuParts(M: typeof Menu) {
  return h(M.Portal, null, () =>
    h(M.Positioner, { sideOffset: 8 }, () =>
      h(M.Popup, null, () => [
        h(M.Arrow),
        h(M.Item, null, () => 'Add to library'),
        h(M.Separator),
        h(M.Group, null, () => [
          h(M.GroupLabel, null, () => 'Sort'),
          h(M.RadioGroup, { defaultValue: 'date' }, () => [
            h(M.RadioItem, { value: 'date' }, () => [h(M.RadioItemIndicator), 'Date']),
            h(M.RadioItem, { value: 'name' }, () => [h(M.RadioItemIndicator), 'Name']),
          ]),
        ]),
        h(M.CheckboxItem, { defaultChecked: true }, () => [h(M.CheckboxItemIndicator), 'Shuffle']),
        h(M.SubmenuRoot, null, () => [
          h(M.SubmenuTrigger, null, () => 'Add to playlist'),
          h(M.Portal, null, () =>
            h(M.Positioner, null, () => h(M.Popup, null, () => h(M.Item, null, () => 'Jazz'))),
          ),
        ]),
      ]),
    ),
  )
}

const menu = (open: boolean) => () =>
  h(Menu.Root, { defaultOpen: open }, () => [h(Menu.Trigger, null, () => 'Song'), menuParts(Menu)])

const dialog = (open: boolean) => () =>
  h(Dialog.Root, { defaultOpen: open }, () => [
    h(Dialog.Trigger, null, () => 'View notifications'),
    h(Dialog.Portal, null, () => [
      h(Dialog.Backdrop),
      h(Dialog.Popup, null, () => [
        h(Dialog.Title, null, () => 'Notifications'),
        h(Dialog.Description, null, () => 'You are all caught up.'),
        h(Dialog.Close, null, () => 'Close'),
      ]),
    ]),
  ])

const availabilityGrid = () =>
  h(
    AvailabilityGrid.Root,
    {
      minTime: '09:00',
      maxTime: '12:00',
      slotDuration: 60,
      days: [1, 2],
      defaultValue: [{ day: 1, start: '09:00', end: '11:00' }],
      name: 'times',
    },
    () => [
      h(AvailabilityGrid.Grid, null, {
        default: (layout: AvailabilityGridLayout) => [
          h(AvailabilityGrid.GridHeader, null, () =>
            h(AvailabilityGrid.GridRow, null, () => [
              h('td'),
              ...layout.days.map((day) =>
                h(AvailabilityGrid.DayHeader, { key: day.day, day: day.day }),
              ),
            ]),
          ),
          h(AvailabilityGrid.GridBody, null, () =>
            layout.rows.map((row) =>
              h(AvailabilityGrid.GridRow, { key: row.time }, () => [
                h(AvailabilityGrid.TimeHeader, { time: row.time }),
                ...layout.days.map((day) =>
                  h(AvailabilityGrid.Cell, { key: day.day, day: day.day, time: row.time }),
                ),
              ]),
            ),
          ),
        ],
      }),
      h(AvailabilityGrid.ActiveCell),
      h(AvailabilityGrid.Legend, null, () =>
        [0, 1, 2, 3, 4].map((level) => h(AvailabilityGrid.LegendItem, { key: level, level })),
      ),
    ],
  )

const calendarHeatmap = () =>
  h(
    CalendarHeatmap.Root,
    {
      start: '2026-01-01',
      end: '2026-03-31',
      today: '2026-03-10',
      selectionMode: 'range',
      data: { '2026-01-05': 3, '2026-02-10': 9, '2026-03-10': 6 },
    },
    () => [
      h(CalendarHeatmap.Viewport, null, () =>
        h(CalendarHeatmap.Grid, null, {
          default: (layout: CalendarHeatmapLayout) => [
            h(CalendarHeatmap.Caption, null, () => 'Activity'),
            h(CalendarHeatmap.GridHeader, null, () =>
              h(CalendarHeatmap.GridRow, null, () => [
                h(CalendarHeatmap.CornerCell),
                ...layout.months.map((month) =>
                  h(CalendarHeatmap.MonthHeader, { key: month.month, month: month.month }),
                ),
              ]),
            ),
            h(CalendarHeatmap.GridBody, null, () =>
              layout.rows.map((row) =>
                h(CalendarHeatmap.GridRow, { key: row.key }, () => [
                  h(CalendarHeatmap.WeekdayHeader, { weekday: row.weekday!.weekday }),
                  ...row.days.map((day) =>
                    h(CalendarHeatmap.Cell, { key: day.date, date: day.date }),
                  ),
                ]),
              ),
            ),
          ],
        }),
      ),
      h(CalendarHeatmap.Legend, null, () =>
        [0, 1, 2, 3, 4].map((level) => h(CalendarHeatmap.LegendItem, { key: level, level })),
      ),
      h(CalendarHeatmap.ActiveDay),
    ],
  )

const lightbox = (open: boolean) => () =>
  h(
    Lightbox.Root,
    {
      defaultOpen: open,
      defaultValue: 1,
      items: [
        { src: '/a.jpg', alt: 'A lake', width: 800, height: 600, caption: 'Lake' },
        { src: '/b.jpg', alt: 'A hill', width: 600, height: 800, caption: 'Hill' },
        { src: '/c.jpg', alt: 'A field', width: 800, height: 800, caption: 'Field' },
      ],
    },
    () => [
      h(Lightbox.Trigger, { index: 0 }, () => 'A lake'),
      h(Lightbox.Trigger, { index: 1 }, () => 'A hill'),
      h(Lightbox.Portal, null, () => [
        h(Lightbox.Backdrop),
        h(Lightbox.Popup, null, () => [
          h(Lightbox.Value),
          h(Lightbox.ZoomOut),
          h(Lightbox.ZoomIn),
          h(Lightbox.Close),
          h(Lightbox.Viewport, null, {
            item: ({ item, index }: { item: { caption?: string }; index: number }) => [
              h(Lightbox.Slide, { index }, () => [
                h(Lightbox.Image, { index }),
                h(Lightbox.Caption, { index }, () => item.caption),
              ]),
            ],
          }),
          h(Lightbox.Previous),
          h(Lightbox.Next),
          h(Lightbox.Thumbnails, null, () =>
            [0, 1, 2].map((index) => h(Lightbox.Thumbnail, { index })),
          ),
        ]),
      ]),
    ],
  )

const alertDialog = (open: boolean) => () =>
  h(AlertDialog.Root, { defaultOpen: open }, () => [
    h(AlertDialog.Trigger, null, () => 'Discard draft'),
    h(AlertDialog.Portal, null, () => [
      h(AlertDialog.Backdrop),
      h(AlertDialog.Popup, null, () => [
        h(AlertDialog.Title, null, () => 'Discard draft?'),
        h(AlertDialog.Description, null, () => 'You cannot undo this action.'),
        h(AlertDialog.Close, null, () => 'Cancel'),
      ]),
    ]),
  ])

const drawer = (open: boolean) => () =>
  h(Drawer.Root, { defaultOpen: open }, () => [
    h(Drawer.Trigger, null, () => 'Open drawer'),
    h(Drawer.Portal, null, () => [
      h(Drawer.Backdrop),
      h(Drawer.Viewport, null, () =>
        h(Drawer.Popup, null, () =>
          h(Drawer.Content, null, () => [
            h(Drawer.Title, null, () => 'Drawer'),
            h(Drawer.Description, null, () => 'Swipe down to close.'),
            h(Drawer.Close, null, () => 'Close'),
          ]),
        ),
      ),
    ]),
  ])

const popover = (open: boolean) => () =>
  h(Popover.Root, { defaultOpen: open }, () => [
    h(Popover.Trigger, null, () => 'Notifications'),
    h(Popover.Portal, null, () =>
      h(Popover.Positioner, { sideOffset: 8 }, () =>
        h(Popover.Popup, null, () => [
          h(Popover.Arrow),
          h(Popover.Title, null, () => 'Notifications'),
          h(Popover.Description, null, () => 'You are all caught up.'),
          h(Popover.Close, null, () => 'Close'),
        ]),
      ),
    ),
  ])

const tour = (open: boolean) => () =>
  h('div', null, [
    h('button', { type: 'button', id: 'tour-target' }, 'Search'),
    h(
      Tour.Root,
      {
        defaultOpen: open,
        steps: [
          { id: 'search', target: '#tour-target', data: { title: 'Search' } },
          { id: 'done', data: { title: 'Done' } },
        ],
      },
      {
        default: ({ step }: { step: { data?: { title: string } } | null }) => [
          h(Tour.Trigger, null, () => 'Start tour'),
          h(Tour.Portal, null, () => [
            h(Tour.Backdrop),
            h(Tour.Spotlight),
            h(Tour.Positioner, null, () =>
              h(Tour.Popup, null, () => [
                h(Tour.Arrow),
                h(Tour.Title, null, () => step?.data?.title),
                h(Tour.Description, null, () => 'A step of the tour.'),
                h(Tour.Progress),
                h(Tour.Previous),
                h(Tour.Next),
                h(Tour.Skip),
                h(Tour.Close),
              ]),
            ),
          ]),
        ],
      },
    ),
  ])

const tooltip = (open: boolean) => () =>
  h(Tooltip.Provider, null, () =>
    h(Tooltip.Root, { defaultOpen: open }, () => [
      h(Tooltip.Trigger, { 'aria-label': 'Bold' }, () => 'B'),
      h(Tooltip.Portal, null, () =>
        h(Tooltip.Positioner, { sideOffset: 8 }, () =>
          h(Tooltip.Popup, null, () => [h(Tooltip.Arrow), 'Bold']),
        ),
      ),
    ]),
  )

const truncatedText = (open: boolean) => () =>
  h(TruncatedText.Root, { truncate: 'middle', defaultOpen: open }, () => [
    h(TruncatedText.Text, null, () => 'packages/app/src/components/Navigation.tsx'),
    h(TruncatedText.Portal, null, () =>
      h(TruncatedText.Positioner, { sideOffset: 8 }, () =>
        h(TruncatedText.Popup, null, () => [h(TruncatedText.Arrow)]),
      ),
    ),
  ])

const previewCard = (open: boolean) => () =>
  h(PreviewCard.Root, { defaultOpen: open }, () => [
    h(PreviewCard.Trigger, { href: '#typography' }, () => 'typography'),
    h(PreviewCard.Portal, null, () =>
      h(PreviewCard.Positioner, { sideOffset: 8 }, () =>
        h(PreviewCard.Popup, null, () => [h(PreviewCard.Arrow), 'Typography is the art.']),
      ),
    ),
  ])

const select = (open: boolean) => () =>
  h(Select.Root, { defaultOpen: open, defaultValue: 'apple' }, () => [
    h(Select.Label, null, () => 'Fruit'),
    h(Select.Trigger, null, () => [h(Select.Value), h(Select.Icon)]),
    h(Select.Portal, null, () =>
      h(Select.Positioner, null, () =>
        h(Select.Popup, null, () => [
          h(Select.ScrollUpArrow),
          h(Select.List, null, () =>
            h(Select.Group, null, () => [
              h(Select.GroupLabel, null, () => 'Fruits'),
              ...FRUITS.map((fruit) =>
                h(Select.Item, { key: fruit, value: fruit.toLowerCase() }, () => [
                  h(Select.ItemIndicator),
                  h(Select.ItemText, null, () => fruit),
                ]),
              ),
            ]),
          ),
          h(Select.ScrollDownArrow),
        ]),
      ),
    ),
  ])

const TREE_CHILDREN: Record<string, string[]> = { docs: ['intro', 'api'] }
const TREE_NAMES: Record<string, string> = {
  docs: 'Docs',
  intro: 'Intro.md',
  api: 'API.md',
  readme: 'Readme.md',
}

function treeNodes(T: typeof Tree | typeof TreeSelect, values: string[]): VNode[] {
  return values.map((value) =>
    h(T.Item, { key: value, value }, () => [
      h(T.ItemContent, null, () => [
        h(T.ItemToggle, null, () => '>'),
        h(T.ItemIndicator, null, () => '*'),
        h(T.ItemText, null, () => TREE_NAMES[value]),
      ]),
      TREE_CHILDREN[value] ? h(T.Group, null, () => treeNodes(T, TREE_CHILDREN[value])) : null,
    ]),
  )
}

const treeSelect = (open: boolean) => () =>
  h(
    TreeSelect.Root,
    {
      defaultOpen: open,
      defaultValue: 'intro',
      defaultExpanded: ['docs'],
      name: 'file',
      items: ['docs', 'readme'],
      getItemChildren: (value: string) => TREE_CHILDREN[value],
      itemToStringLabel: (value: string) => TREE_NAMES[value],
    },
    () => [
      h(TreeSelect.Trigger, null, () => [
        h(TreeSelect.Value, { placeholder: 'Pick a file' }),
        h(TreeSelect.Icon),
      ]),
      h(TreeSelect.Clear),
      h(TreeSelect.Portal, null, () =>
        h(TreeSelect.Positioner, null, () =>
          h(TreeSelect.Popup, null, () => [
            h(TreeSelect.Input, { 'aria-label': 'Filter' }),
            h(TreeSelect.Tree, { 'aria-label': 'Files' }, () =>
              treeNodes(TreeSelect, ['docs', 'readme']),
            ),
            h(TreeSelect.Empty, null, () => 'No files'),
          ]),
        ),
      ),
    ],
  )

const CASCADER_CHILDREN: Record<string, string[]> = {
  asia: ['japan'],
  japan: ['tokyo', 'osaka'],
}
const CASCADER_NAMES: Record<string, string> = {
  asia: 'Asia',
  japan: 'Japan',
  tokyo: 'Tokyo',
  osaka: 'Osaka',
  europe: 'Europe',
}

const cascaderColumns = () =>
  h(Cascader.Columns, null, {
    column: (column: any) =>
      h(
        Cascader.Column,
        { key: column.level, column },
        {
          item: (item: string) =>
            h(Cascader.Item, { key: item, value: item }, () => [
              h(Cascader.ItemIndicator, null, () => '*'),
              h(Cascader.ItemText),
              h(Cascader.ItemIcon),
            ]),
        },
      ),
  })

const cascaderData = {
  items: ['asia', 'europe'],
  getItemChildren: (value: string) => CASCADER_CHILDREN[value],
  itemToStringLabel: (value: string) => CASCADER_NAMES[value],
  defaultValue: 'tokyo',
  name: 'city',
}

const cascader = (open: boolean) => () =>
  h(Cascader.Root, { ...cascaderData, defaultOpen: open }, () => [
    h(Cascader.Label, null, () => 'Location'),
    h(Cascader.Trigger, null, () => [
      h(Cascader.Value, { placeholder: 'Choose a city' }),
      h(Cascader.Icon),
    ]),
    h(Cascader.Clear),
    h(Cascader.Portal, null, () =>
      h(Cascader.Positioner, null, () =>
        h(Cascader.Popup, null, () => [
          h(Cascader.Input, { 'aria-label': 'Search' }),
          cascaderColumns(),
          h(Cascader.Empty, null, () => 'No places'),
        ]),
      ),
    ),
  ])

const combobox = (open: boolean) => () =>
  h(Combobox.Root, { items: FRUITS, defaultOpen: open }, () => [
    h(Combobox.InputGroup, null, () => [
      h(Combobox.Input, { placeholder: 'e.g. Apple' }),
      h(Combobox.Clear),
      h(Combobox.Trigger),
    ]),
    h(Combobox.Portal, null, () =>
      h(Combobox.Positioner, null, () =>
        h(Combobox.Popup, null, () => [
          h(Combobox.Empty, null, () => 'No fruits found.'),
          h(Combobox.List, null, (item: string) =>
            h(Combobox.Item, { key: item, value: item }, () => [h(Combobox.ItemIndicator), item]),
          ),
        ]),
      ),
    ),
  ])

const autocomplete = (open: boolean) => () =>
  h(Autocomplete.Root, { items: FRUITS, defaultOpen: open }, () => [
    h(Autocomplete.Input, { placeholder: 'Search fruits' }),
    h(Autocomplete.Portal, null, () =>
      h(Autocomplete.Positioner, null, () =>
        h(Autocomplete.Popup, null, () => [
          h(Autocomplete.Empty, null, () => 'No fruits found.'),
          h(Autocomplete.List, null, (item: string) =>
            h(Autocomplete.Item, { key: item, value: item }, () => item),
          ),
        ]),
      ),
    ),
  ])

const contextMenu = (open: boolean) => () =>
  h(ContextMenu.Root, { defaultOpen: open }, () => [
    h(ContextMenu.Trigger, null, () => 'Right click here'),
    menuParts(ContextMenu as unknown as typeof Menu),
  ])

const menubar = () =>
  h(Menubar, null, () =>
    ['File', 'Edit'].map((label) =>
      h(Menu.Root, { key: label }, () => [h(Menu.Trigger, null, () => label), menuParts(Menu)]),
    ),
  )

const navigationMenu = (open: boolean) => () =>
  h(NavigationMenu.Root, { defaultValue: open ? 'overview' : null }, () => [
    h(NavigationMenu.List, null, () => [
      h(NavigationMenu.Item, { value: 'overview' }, () => [
        h(NavigationMenu.Trigger, null, () => ['Overview', h(NavigationMenu.Icon)]),
        h(NavigationMenu.Content, null, () =>
          h(NavigationMenu.Link, { href: '#quick-start' }, () => 'Quick start'),
        ),
      ]),
      h(NavigationMenu.Item, null, () =>
        h(NavigationMenu.Link, { href: '#github' }, () => 'GitHub'),
      ),
    ]),
    h(NavigationMenu.Portal, null, () =>
      h(NavigationMenu.Positioner, { sideOffset: 8 }, () =>
        h(NavigationMenu.Popup, null, () => [h(NavigationMenu.Arrow), h(NavigationMenu.Viewport)]),
      ),
    ),
  ])

function slider(thumbAlignment: 'center' | 'edge') {
  return () =>
    h(Slider.Root, { defaultValue: [25, 45], thumbAlignment }, () => [
      h(Slider.Label, null, () => 'Price'),
      h(Slider.Value),
      h(Slider.Control, null, () =>
        h(Slider.Track, null, () => [
          h(Slider.Indicator),
          h(Slider.Thumb, { index: 0 }),
          h(Slider.Thumb, { index: 1 }),
        ]),
      ),
    ])
}

function tabs(renderBeforeHydration: boolean) {
  return () =>
    h(Tabs.Root, { defaultValue: 'overview' }, () => [
      h(Tabs.List, null, () => [
        h(Tabs.Tab, { value: 'overview' }, () => 'Overview'),
        h(Tabs.Tab, { value: 'projects' }, () => 'Projects'),
        h(Tabs.Indicator, { renderBeforeHydration }),
      ]),
      h(Tabs.Panel, { value: 'overview' }, () => 'Overview panel'),
      h(Tabs.Panel, { value: 'projects' }, () => 'Projects panel'),
    ])
}

const SIGNATURE = [
  {
    pointerType: 'mouse' as const,
    points: [
      { x: 20, y: 30, pressure: 0.5 },
      { x: 60, y: 40, pressure: 0.5 },
      { x: 100, y: 60, pressure: 0.5 },
    ],
  },
]

const signaturePad = (format: 'png' | 'svg') => () =>
  h(Field.Root, null, () => [
    h(Field.Label, null, () => 'Signature'),
    h(SignaturePad.Root, { defaultValue: SIGNATURE, name: 'signature', format }, () => [
      h(SignaturePad.Control, { style: { width: '300px', height: '150px' } }, () => [
        h(SignaturePad.Guide, null, () => 'x'),
        h(SignaturePad.Strokes),
      ]),
      h(SignaturePad.Clear, null, () => 'Clear'),
      h(SignaturePad.Undo, null, () => 'Undo'),
      h(SignaturePad.Redo, null, () => 'Redo'),
    ]),
  ])

const STANDUP = {
  id: 'standup',
  title: 'Standup',
  start: '2026-11-10T09:00',
  end: '2026-11-10T09:30',
}

const announcement = (value: string, text: string) =>
  h(AnnouncementBanner.Item, { value }, () => [text, h(AnnouncementBanner.Close, null, () => 'x')])

const bottomNavigationItem = (href: string, label: string, active: boolean, badge?: string) =>
  h(BottomNavigation.Item, null, () => [
    h(BottomNavigation.Link, { href, active }, () => [
      h(BottomNavigation.Icon, null, () => '*'),
      h(BottomNavigation.Label, null, () => label),
      ...(badge ? [h(BottomNavigation.Badge, null, () => badge)] : []),
    ]),
  ])

const sectionNavItem = (href: string, label: string, active: boolean) =>
  h(SectionNav.Item, null, () => [h(SectionNav.Link, { href, active }, () => label)])

export const compositions: Composition[] = [
  {
    name: 'AnimatedImage',
    render: () => [
      h(AnimatedImage.Root, null, () => [
        h(AnimatedImage.PlayControl),
        h(AnimatedImage.Image, { alt: 'A cat', src: '/cat.gif', stillSrc: '/cat.png' }),
      ]),
      h(AnimatedImage.Root, null, () => [
        h(AnimatedImage.PlayControl),
        h(AnimatedImage.Image, { alt: 'A cat', src: '/cat.gif' }),
        h(AnimatedImage.Still),
      ]),
    ],
  },
  {
    name: 'Accordion',
    render: () =>
      h(Accordion.Root, { defaultValue: ['a'] }, () =>
        ['a', 'b'].map((value) =>
          h(Accordion.Item, { key: value, value }, () => [
            h(Accordion.Header, null, () => h(Accordion.Trigger, null, () => `Question ${value}`)),
            h(Accordion.Panel, null, () => `Answer ${value}`),
          ]),
        ),
      ),
  },
  { name: 'AlertDialog', render: alertDialog(false) },
  { name: 'AlertDialog (open)', render: alertDialog(true) },
  {
    name: 'AngleSlider',
    render: () =>
      h(AngleSlider.Root, { defaultValue: 90, name: 'angle' }, () => [
        h(AngleSlider.Label, null, () => 'Rotation'),
        h(AngleSlider.Control, null, () => [
          h(AngleSlider.Indicator),
          ...[0, 90, 180, 270].map((value) => h(AngleSlider.Marker, { key: value, value })),
          h(AngleSlider.Thumb),
        ]),
        h(AngleSlider.Value),
      ]),
  },
  { name: 'Autocomplete', render: autocomplete(false) },
  { name: 'Autocomplete (open)', render: autocomplete(true) },
  {
    name: 'Avatar',
    render: () =>
      h(Avatar.Root, null, () => [
        h(Avatar.Image, { src: 'https://example.com/avatar.png', alt: '' }),
        h(Avatar.Fallback, null, () => 'LT'),
      ]),
  },
  { name: 'Button', render: () => h(Button, null, () => 'Submit') },
  {
    name: 'Checkbox',
    render: () =>
      h('label', null, [
        h(Checkbox.Root, { defaultChecked: true }, () => h(Checkbox.Indicator)),
        'Enable notifications',
      ]),
  },
  {
    name: 'CheckboxGroup',
    render: () =>
      h(CheckboxGroup, { defaultValue: ['apple'], allValues: ['apple', 'banana'] }, () => [
        h('label', null, [h(Checkbox.Root, { parent: true }, () => h(Checkbox.Indicator)), 'All']),
        ...['apple', 'banana'].map((value) =>
          h('label', { key: value }, [
            h(Checkbox.Root, { value }, () => h(Checkbox.Indicator)),
            value,
          ]),
        ),
      ]),
  },
  {
    name: 'Clipboard',
    render: () =>
      h(Clipboard.Root, { value: 'https://example.com/r/42' }, () => [
        h(Clipboard.Label, null, () => 'Share link'),
        h(Clipboard.Input),
        h(Clipboard.Value),
        h(Clipboard.Trigger, null, () => h(Clipboard.Indicator, null, () => h('svg'))),
      ]),
  },
  {
    name: 'Collapsible',
    render: () =>
      h(Collapsible.Root, { defaultOpen: true }, () => [
        h(Collapsible.Trigger, null, () => 'Recovery keys'),
        h(Collapsible.Panel, null, () => 'alien-bean-pasta'),
      ]),
  },
  { name: 'Combobox', render: combobox(false) },
  { name: 'Combobox (open)', render: combobox(true) },
  {
    name: 'Composite',
    render: () =>
      h(
        Composite.Root,
        { role: 'toolbar', 'aria-label': 'Format', defaultHighlightedIndex: 1 },
        () => [
          h(Composite.Item, { render: h('button', { type: 'button' }) }, () => 'Bold'),
          h(Composite.Item, { render: h('button', { type: 'button' }) }, () => 'Italic'),
          h(
            Composite.Item,
            {
              disabled: true,
              focusableWhenDisabled: false,
              render: h('button', { type: 'button' }),
            },
            () => 'Underline',
          ),
        ],
      ),
  },
  { name: 'ContextMenu', render: contextMenu(false) },
  { name: 'ContextMenu (open)', render: contextMenu(true) },
  { name: 'ColorMode', render: () => h(ColorModeText) },
  {
    name: 'CSPProvider',
    render: () =>
      h(CSPProvider, { nonce: 'abc' }, () =>
        h(ScrollArea.Root, null, () => h(ScrollArea.Viewport, null, () => 'Content')),
      ),
  },
  { name: 'Dialog', render: dialog(false) },
  { name: 'Dialog (open)', render: dialog(true) },
  {
    name: 'DirectionProvider',
    render: () =>
      h(DirectionProvider, { direction: 'rtl' }, () =>
        h(Slider.Root, { defaultValue: 25 }, () =>
          h(Slider.Control, null, () =>
            h(Slider.Track, null, () => [h(Slider.Indicator), h(Slider.Thumb)]),
          ),
        ),
      ),
  },
  { name: 'Drawer', render: drawer(false) },
  { name: 'Drawer (open)', render: drawer(true) },
  {
    name: 'Field',
    render: () =>
      h(Field.Root, null, () => [
        h(Field.Label, null, () => 'Name'),
        h(Field.Control, { placeholder: 'Required', required: true }),
        h(Field.Description, null, () => 'Visible on your profile'),
        h(Field.Error, { match: 'valueMissing' }, () => 'Please enter your name'),
      ]),
  },
  {
    name: 'Fieldset',
    render: () =>
      h(Fieldset.Root, null, () => [
        h(Fieldset.Legend, null, () => 'Billing details'),
        h(Field.Root, null, () => [h(Field.Label, null, () => 'Company'), h(Field.Control)]),
      ]),
  },
  {
    name: 'Form',
    render: () =>
      h(Form, null, () => [
        h(Field.Root, { name: 'url' }, () => [
          h(Field.Label, null, () => 'Homepage'),
          h(Field.Control, { type: 'url', required: true }),
          h(Field.Error),
        ]),
        h(Button, { type: 'submit' }, () => 'Submit'),
      ]),
  },
  { name: 'Input', render: () => h(Input, { placeholder: 'Name' }) },
  {
    name: 'PasswordInput in a Field',
    render: () =>
      h(Field.Root, { name: 'password' }, () => [
        h(Field.Label, null, () => 'Password'),
        h(PasswordInput.Root, null, () => [
          h(PasswordInput.Input, { required: true }),
          h(PasswordInput.Toggle, null, () => h(PasswordInput.Indicator)),
        ]),
      ]),
  },
  {
    name: 'SearchField in a Field',
    render: () =>
      h(Field.Root, { name: 'query' }, () => [
        h(Field.Label, null, () => 'Search'),
        h(SearchField.Root, { defaultValue: 'apples' }, () => [
          h(SearchField.Icon),
          h(SearchField.Input),
          h(SearchField.Clear, null, () => '×'),
        ]),
      ]),
  },
  {
    name: 'ImageCropper',
    render: () =>
      h(
        ImageCropper.Root,
        { name: 'crop', defaultValue: { x: 10, y: 10, width: 80, height: 60 } },
        () => [
          h(ImageCropper.Viewport, null, () => [
            h(ImageCropper.Image, { src: '/photo.jpg', alt: 'Photo', crossOrigin: 'anonymous' }),
            h(ImageCropper.Area, null, () => [
              h(ImageCropper.Grid),
              h(ImageCropper.Handle, { position: 'top-left' }),
            ]),
          ]),
          h(ImageCropper.Status),
        ],
      ),
  },
  { name: 'CalendarHeatmap', render: calendarHeatmap },
  { name: 'AvailabilityGrid', render: availabilityGrid },
  {
    name: 'PromptInput',
    render: () => [
      h(PromptInput.Root, { history: ['first'] }, () => [
        h(PromptInput.Input, { 'aria-label': 'Message', placeholder: 'Ask anything', maxRows: 6 }),
        h(PromptInput.Submit),
      ]),
      h(PromptInput.Root, { submitMode: 'mod-enter', status: 'streaming' }, () => [
        h(PromptInput.Input, { 'aria-label': 'Message', defaultValue: 'Draft' }),
        h(PromptInput.Submit, null, () => 'Stop'),
      ]),
    ],
  },
  {
    name: 'InlineCompletion',
    render: () => [
      h(InlineCompletion.Root, null, () => [
        h(InlineCompletion.Input, { 'aria-label': 'Reply', defaultValue: 'Hello' }),
        h(InlineCompletion.Ghost),
        h(InlineCompletion.Accept, null, () => 'Accept'),
      ]),
      h(InlineCompletion.Root, { defaultSuggestion: ' world' }, () => [
        h(PromptInput.Root, null, () => h(PromptInput.Input, { 'aria-label': 'Message' })),
        h(InlineCompletion.Ghost),
      ]),
    ],
  },
  {
    name: 'ImageCompare',
    render: () => [
      h(ImageCompare.Root, null, () => [
        h(ImageCompare.Before, null, () => 'Before'),
        h(ImageCompare.After, null, () => 'After'),
        h(ImageCompare.Divider),
        h(ImageCompare.Handle, { 'aria-label': 'Comparison' }),
      ]),
      h(ImageCompare.Root, { defaultValue: 25, orientation: 'vertical', step: 0.5 }, () => [
        h(ImageCompare.Before, null, () => 'Before'),
        h(ImageCompare.After, null, () => 'After'),
        h(ImageCompare.Handle, { 'aria-label': 'Comparison' }),
      ]),
    ],
  },
  {
    name: 'PhoneInput',
    render: () => [
      h(Field.Root, { name: 'phone' }, () => [
        h(Field.Label, null, () => 'Phone'),
        h(
          PhoneInput.Root,
          { metadata: phoneMetadata, locale: 'en', defaultValue: '+905321234567' },
          () => [
            h(PhoneInput.Trigger, { 'aria-label': 'Country' }, () => [
              h(PhoneInput.Flag),
              h(PhoneInput.CallingCode),
              h(PhoneInput.Icon),
            ]),
            h(PhoneInput.Input),
            h(PhoneInput.Portal, null, () =>
              h(PhoneInput.Positioner, null, () =>
                h(PhoneInput.Popup, null, () => [
                  h(PhoneInput.Search, { 'aria-label': 'Search countries' }),
                  h(PhoneInput.Empty, null, () => 'No country found'),
                  h(PhoneInput.List, null, (region: string) =>
                    h(PhoneInput.Item, { key: region, value: region }, () => [
                      h(PhoneInput.Flag),
                      region,
                      h(PhoneInput.CallingCode),
                    ]),
                  ),
                ]),
              ),
            ),
          ],
        ),
      ]),
      h(
        PhoneInput.Root,
        {
          metadata: phoneMetadata,
          locale: 'en',
          defaultCountry: 'TR',
          name: 'tel',
          countryName: 'country',
        },
        () => [
          h(PhoneInput.Trigger, { 'aria-label': 'Country' }, () =>
            h(PhoneInput.Value, { placeholder: 'Country' }),
          ),
          h(PhoneInput.CallingCode),
          h(PhoneInput.Input, { 'aria-label': 'Phone' }),
        ],
      ),
    ],
  },
  {
    name: 'AlphabetIndex',
    render: () => [
      h(AlphabetIndex.Root, null, () => [
        h(AlphabetIndex.Section, { value: 'A' }, () => 'Ada'),
        h(AlphabetIndex.Section, { value: 'C' }, () => 'Cem'),
        h(AlphabetIndex.List, null, () => [
          h(AlphabetIndex.Item, { value: 'A' }, () => 'A'),
          h(AlphabetIndex.Item, { value: 'B', disabled: true }, () => 'B'),
          h(AlphabetIndex.Item, { value: 'C' }, () => 'C'),
        ]),
        h(AlphabetIndex.Bubble),
      ]),
    ],
  },
  {
    name: 'VoiceRecorder',
    render: () => [
      h(VoiceRecorder.Root, { name: 'message' }, () => [
        h(VoiceRecorder.Trigger, null, () => 'Record'),
        h(VoiceRecorder.Pause),
        h(VoiceRecorder.Cancel),
        h(VoiceRecorder.Time),
        h(VoiceRecorder.Waveform),
        h(VoiceRecorder.Audio),
        h(VoiceRecorder.Error),
        h(VoiceRecorder.Status),
      ]),
    ],
  },
  {
    name: 'PaymentCard',
    render: () => [
      h(PaymentCard.Root, null, () => [
        h(Field.Root, { name: 'number' }, () => [
          h(Field.Label, null, () => 'Card number'),
          h(PaymentCard.Number, { defaultValue: '4111111111111111' }),
          h(Field.Description, null, () => [h(PaymentCard.Brand)]),
        ]),
        h(PaymentCard.Expiry, { 'aria-label': 'Expiry date (MM/YY)', defaultValue: '1229' }),
        h(PaymentCard.Cvc, { 'aria-label': 'Security code' }),
      ]),
    ],
  },
  {
    name: 'CameraCapture',
    render: () => [
      h(CameraCapture.Root, null, () => [
        h(CameraCapture.Video),
        h(CameraCapture.Preview),
        h(CameraCapture.ErrorMessage),
        h(CameraCapture.StartTrigger, null, () => 'Start camera'),
        h(CameraCapture.CaptureTrigger, null, () => 'Take photo'),
        h(CameraCapture.RetakeTrigger, null, () => 'Retake'),
        h(CameraCapture.ConfirmTrigger, null, () => 'Use photo'),
        h(CameraCapture.StopTrigger, null, () => 'Stop'),
        h(CameraCapture.DeviceSelect),
      ]),
    ],
  },
  {
    name: 'BottomNavigation',
    render: () => [
      h(BottomNavigation.Root, { 'aria-label': 'Main' }, () => [
        h(BottomNavigation.List, null, () => [
          bottomNavigationItem('#home', 'Home', true),
          bottomNavigationItem('#inbox', 'Inbox', false, '3'),
          bottomNavigationItem('#profile', 'Profile', false),
        ]),
      ]),
    ],
  },
  {
    name: 'Citation',
    render: () => [
      h(
        Citation.Root,
        {
          sources: [
            { id: 'alpha', title: 'Alpha report' },
            { id: 'beta', title: 'Beta survey' },
          ],
          references: ['alpha', ['alpha', 'beta'], 'beta'],
        },
        () => [
          h(Citation.Trigger, { sources: 'alpha' }),
          h(Citation.Trigger, { sources: ['alpha', 'beta'] }),
          h(Citation.NoteRef, { source: 'beta' }),
          h(Citation.Portal, null, () =>
            h(Citation.Positioner, { sideOffset: 8 }, () =>
              h(Citation.Popup, null, () => [
                h(Citation.Title),
                h(Citation.Page, { source: 'alpha' }, () => 'Alpha report'),
                h(Citation.ListLink),
              ]),
            ),
          ),
          h(Citation.List, null, () => [
            h(Citation.ListItem, { source: 'alpha' }, () => [
              'Alpha report ',
              h(Citation.BackLink),
            ]),
            h(Citation.ListItem, { source: 'beta' }, () => ['Beta survey ', h(Citation.BackLink)]),
          ]),
        ],
      ),
    ],
  },
  {
    name: 'AnnouncementBanner',
    render: () =>
      h(
        AnnouncementBanner.Root,
        { items: [{ value: 'outage', priority: 1 }, { value: 'release' }] },
        () => [
          h(AnnouncementBanner.Status),
          h(AnnouncementBanner.Region, null, () => [
            announcement('outage', 'Uploads are failing.'),
            announcement('release', 'Version 4 is out.'),
          ]),
        ],
      ),
  },
  {
    name: 'SectionNav',
    render: () => [
      h(SectionNav.Root, { 'aria-label': 'Repository' }, () => [
        h(SectionNav.List, null, () => [
          sectionNavItem('#code', 'Code', true),
          sectionNavItem('#issues', 'Issues 12', false),
          sectionNavItem('#settings', 'Settings', false),
          h(SectionNav.Indicator, { renderBeforeHydration: true }),
        ]),
      ]),
    ],
  },
  {
    name: 'Log',
    render: () =>
      h(Log.Root, null, () => [
        h(Log.Viewport, { 'aria-label': 'Build output', renderBeforeHydration: true }, () =>
          h(Log.Content, null, () => [
            h(Log.Item, null, () => 'Installing'),
            h(Log.Item, null, () => 'Compiling'),
            h(Log.Item, { pending: true }, () => 'Testing'),
          ]),
        ),
        h(Log.JumpToEnd),
        h(Log.Status),
      ]),
  },
  {
    name: 'WheelPicker',
    render: () => [
      h(WheelPicker.Root, { 'aria-label': 'Time' }, () => [
        h(WheelPicker.Indicator),
        h(WheelPicker.ColumnLabel, null, () => 'Hour'),
        h(
          WheelPicker.Column,
          { name: 'hour', items: ['07', '08', '09'], defaultValue: '08' },
          {
            default: ({ item }: { item: string }) => [
              h(WheelPicker.Item, { value: item }, () => item),
            ],
          },
        ),
      ]),
    ],
  },
  {
    name: 'ReasoningDisclosure',
    render: () =>
      h(ReasoningDisclosure.Root, { defaultOpen: true, duration: 65000 }, () => [
        h(ReasoningDisclosure.Trigger, null, () => ['Thinking ', h(ReasoningDisclosure.Time)]),
        h(ReasoningDisclosure.Panel, null, () =>
          h(ReasoningDisclosure.Viewport, null, () => 'The question asks for a list.'),
        ),
        h(ReasoningDisclosure.Status),
      ]),
  },
  {
    name: 'MessageThread',
    render: () => {
      const date = Date.UTC(2026, 0, 5, 9, 30)
      const message = (props: { messageId: string }, author: string, body: string) =>
        h(MessageThread.Message, props, () => [
          h(MessageThread.Author, null, () => author),
          h(MessageThread.Time, { date }),
          h(MessageThread.Body, null, () => body),
        ])
      return h(MessageThread.Root, { locale: 'en-US', timeZone: 'UTC' }, () => [
        h(
          MessageThread.Viewport,
          { 'aria-label': 'Conversation', renderBeforeHydration: true },
          () =>
            h(MessageThread.Content, null, () => [
              h(MessageThread.DateSeparator, { date }),
              message({ messageId: 'a' }, 'Ada', 'Is the report ready?'),
              h(MessageThread.UnreadMarker),
              h(MessageThread.Message, { messageId: 'b', pending: true }, () => [
                h(MessageThread.Author, null, () => 'Grace'),
                h(MessageThread.Time, { date }),
                h(MessageThread.Body, null, () => 'Sending'),
                h(MessageThread.Branches, { defaultBranch: 1, branchCount: 3 }, () => [
                  h(MessageThread.BranchPrevious, null, () => '<'),
                  h(MessageThread.BranchCount),
                  h(MessageThread.BranchNext, null, () => '>'),
                ]),
              ]),
            ]),
        ),
        h(MessageThread.JumpToEnd),
        h(MessageThread.Status),
      ])
    },
  },
  {
    name: 'SwipeActions',
    render: () => [
      h(SwipeActions.Root, null, () => [
        h(SwipeActions.Actions, { side: 'start' }, () => [
          h(SwipeActions.Action, null, () => 'Pin'),
        ]),
        h(SwipeActions.Content, null, () => [
          'Report.pdf',
          h(SwipeActions.Trigger, { 'aria-label': 'More actions for Report.pdf' }, () => 'More'),
        ]),
        h(SwipeActions.Actions, { side: 'end' }, () => [
          h(SwipeActions.Action, null, () => 'Archive'),
          h(SwipeActions.Action, { fullSwipe: true }, () => 'Delete'),
        ]),
      ]),
    ],
  },
  {
    name: 'LinkCard',
    render: () => [
      h(LinkCard.Root, null, () => [
        h('h3', [h(LinkCard.Link, { href: '#post' }, () => 'Title')]),
        h('p', 'Text'),
        h('button', { type: 'button' }, 'Save'),
      ]),
    ],
  },
  {
    name: 'SearchHighlight',
    render: () => [
      h(SearchHighlight.Root, { defaultQuery: 'Saved' }, () => [
        h(SearchHighlight.Search, null, () => [h(SearchField.Input, { 'aria-label': 'Find' })]),
        h(SearchHighlight.Count),
        h(SearchHighlight.Previous, null, () => 'Previous'),
        h(SearchHighlight.Next, null, () => 'Next'),
        h(SearchHighlight.Content, null, () => 'Saved addresses'),
      ]),
    ],
  },
  {
    name: 'ListDetail',
    render: () =>
      h(ListDetail.Root, { defaultValue: 'a' }, () => [
        h(ListDetail.List, null, () => [
          h(ListDetail.Item, { value: 'a' }, () => 'First'),
          h(ListDetail.Item, { value: 'b', disabled: true }, () => 'Second'),
        ]),
        h(ListDetail.Detail, null, () => [
          h(ListDetail.Back, null, () => 'Back'),
          h(ListDetail.Title, null, () => 'Subject'),
        ]),
      ]),
  },
  {
    name: 'ListDetail (empty)',
    render: () =>
      h(ListDetail.Root, null, () => [
        h(ListDetail.List, null, () => [h(ListDetail.Item, { value: 'a' }, () => 'First')]),
        h(ListDetail.Detail, null, () => [h(ListDetail.Empty, null, () => 'Nothing open')]),
      ]),
  },
  { name: 'Lightbox', render: lightbox(false) },
  { name: 'Lightbox (open)', render: lightbox(true) },
  {
    name: 'Marquee',
    render: () =>
      h(Marquee.Root, { 'aria-label': 'Partners' }, () => [
        h(Marquee.PlayControl),
        h(Marquee.Viewport, null, () =>
          h(Marquee.Content, { render: h('ul') }, () =>
            ['Acme', 'Globex'].map((name) => h('li', { key: name }, h('a', { href: '#' }, name))),
          ),
        ),
      ]),
  },
  {
    name: 'MediaPlayer',
    render: () =>
      h(MediaPlayer.Root, { 'aria-label': 'Talk' }, () => [
        h(MediaPlayer.Media, { src: 'talk.mp4', preload: 'metadata' }),
        h(MediaPlayer.Error),
        h(MediaPlayer.Controls, null, () => [
          h(MediaPlayer.PlayButton),
          h(MediaPlayer.SeekButton, { amount: -10 }),
          h(MediaPlayer.SeekButton),
          h(MediaPlayer.Seek, null, () =>
            h(MediaPlayer.SeekControl, null, () =>
              h(MediaPlayer.SeekTrack, null, () => [
                h(MediaPlayer.SeekBuffered),
                h(MediaPlayer.SeekIndicator),
                h(MediaPlayer.SeekThumb),
              ]),
            ),
          ),
          h(MediaPlayer.Time),
          h(MediaPlayer.Time, { type: 'duration' }),
          h(MediaPlayer.MuteButton),
          h(MediaPlayer.Volume, null, () =>
            h(MediaPlayer.VolumeControl, null, () =>
              h(MediaPlayer.VolumeTrack, null, () => [
                h(MediaPlayer.VolumeIndicator),
                h(MediaPlayer.VolumeThumb),
              ]),
            ),
          ),
          h(MediaPlayer.CaptionsButton),
          h(MediaPlayer.PictureInPictureButton),
          h(MediaPlayer.FullscreenButton),
        ]),
      ]),
  },
  {
    name: 'MentionInput',
    render: () =>
      h(MentionInput.Root, { items: FRUITS, defaultValue: 'Hi @ap' }, () => [
        h(MentionInput.Input, { 'aria-label': 'Comment' }),
        h(MentionInput.Portal, null, () =>
          h(MentionInput.Positioner, null, () =>
            h(MentionInput.Popup, null, () => [
              h(MentionInput.Empty, null, () => 'No fruits found.'),
              h(MentionInput.List, null, (item: string) =>
                h(MentionInput.Item, { key: item, value: item }, () => item),
              ),
            ]),
          ),
        ),
      ]),
  },
  {
    name: 'TokenField',
    render: () =>
      h(TokenField.Root, { items: FRUITS, name: 'message', defaultValue: TOKENS }, () => [
        h(TokenField.Input, { 'aria-label': 'Message' }),
        h(TokenField.Portal, null, () =>
          h(TokenField.Positioner, null, () =>
            h(TokenField.Popup, null, () => [
              h(TokenField.Empty, null, () => 'No fruits found.'),
              h(TokenField.List, null, (item: string) =>
                h(TokenField.Item, { key: item, value: item }, () => item),
              ),
            ]),
          ),
        ),
      ]),
  },
  { name: 'Menu', render: menu(false) },
  { name: 'Menu (open)', render: menu(true) },
  { name: 'Menubar', render: menubar },
  {
    name: 'Meter',
    render: () =>
      h(Meter.Root, { value: 24 }, () => [
        h(Meter.Label, null, () => 'Storage used'),
        h(Meter.Value),
        h(Meter.Track, null, () => h(Meter.Indicator)),
      ]),
  },
  {
    name: 'MeterGroup',
    render: () =>
      h(MeterGroup.Root, { value: [20, 40, 10], max: 256 }, () => [
        h(MeterGroup.Label, null, () => 'Storage'),
        h(MeterGroup.Value),
        h(MeterGroup.Track, null, () =>
          [0, 1, 2].map((index) => h(MeterGroup.Indicator, { key: index, index })),
        ),
        ...['Apps', 'Photos', 'System'].map((name, index) =>
          h(MeterGroup.Item, { key: index, index }, () => [
            h(MeterGroup.ItemLabel, null, () => name),
            h(MeterGroup.ItemValue),
          ]),
        ),
      ]),
  },
  { name: 'NavigationMenu', render: navigationMenu(false) },
  { name: 'NavigationMenu (open)', render: navigationMenu(true) },
  {
    name: 'NumberField',
    render: () =>
      h(NumberField.Root, { defaultValue: 100 }, () => [
        h(NumberField.ScrubArea, null, () => h(NumberField.ScrubAreaCursor)),
        h(NumberField.Group, null, () => [
          h(NumberField.Decrement, null, () => '-'),
          h(NumberField.Input),
          h(NumberField.Increment, null, () => '+'),
        ]),
      ]),
  },
  {
    name: 'OTPField',
    render: () =>
      h(OTPField.Root, { length: 4 }, () => [
        h(OTPField.Input),
        h(OTPField.Input),
        h(OTPField.Separator),
        h(OTPField.Input),
        h(OTPField.Input),
      ]),
  },
  { name: 'Popover', render: popover(false) },
  { name: 'Popover (open)', render: popover(true) },
  {
    name: 'Presence',
    render: () => [
      h(Presence, { present: true }, () => 'Shown'),
      h(Presence, { present: false, keepMounted: true }, () => 'Kept'),
      h(Presence, { present: false }, () => 'Absent'),
    ],
  },
  { name: 'PreviewCard', render: previewCard(false) },
  { name: 'PreviewCard (open)', render: previewCard(true) },
  {
    name: 'Progress',
    render: () =>
      h(Progress.Root, { value: 20 }, () => [
        h(Progress.Label, null, () => 'Export data'),
        h(Progress.Value),
        h(Progress.Track, null, () => h(Progress.Indicator)),
      ]),
  },
  {
    name: 'ProgressGroup',
    render: () =>
      h(ProgressGroup.Root, { value: [30, 20] }, () => [
        h(ProgressGroup.Label, null, () => 'Upload'),
        h(ProgressGroup.Value),
        h(ProgressGroup.Track, null, () =>
          [0, 1].map((index) => h(ProgressGroup.Indicator, { key: index, index })),
        ),
        ...['Photos', 'Videos'].map((name, index) =>
          h(ProgressGroup.Item, { key: index, index }, () => [
            h(ProgressGroup.ItemLabel, null, () => name),
            h(ProgressGroup.ItemValue),
          ]),
        ),
      ]),
  },
  {
    name: 'QrCode',
    render: () =>
      h(QrCode.Root, { value: 'https://example.com/r/42', errorCorrection: 'H' }, () => [
        h(QrCode.Frame, null, () => h(QrCode.Pattern)),
        h(QrCode.Overlay, null, () =>
          h('img', { alt: '', src: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' }),
        ),
        h(QrCode.DownloadTrigger, null, () => h('span', { 'aria-hidden': 'true' }, '↓')),
      ]),
  },
  {
    name: 'AgentAvatar',
    render: () =>
      h(AgentAvatar.Root, { state: 'thinking', name: 'Researcher' }, () => h(AgentAvatar.Face)),
  },
  {
    name: 'RadioGroup',
    render: () =>
      h(RadioGroup, { defaultValue: 'fuji' }, () =>
        ['fuji', 'gala'].map((value) =>
          h('label', { key: value }, [h(Radio.Root, { value }, () => h(Radio.Indicator)), value]),
        ),
      ),
  },
  {
    name: 'SegmentGroup',
    render: () =>
      h(SegmentGroup.Root, { 'aria-label': 'View', name: 'view', defaultValue: 'week' }, () => [
        h(SegmentGroup.Indicator, { renderBeforeHydration: true }),
        ...['day', 'week', 'month'].map((value) =>
          h(SegmentGroup.Item, { key: value, value }, () => value),
        ),
      ]),
  },
  {
    name: 'TransferList',
    render: () =>
      h(
        TransferList.Root,
        {
          'aria-label': 'Upgrades',
          name: 'upgrades',
          items: ['Sunroof', 'Tow hitch', 'Rear bike rack'],
          defaultValue: ['Rear bike rack'],
        },
        () => [
          ...(['source', 'target'] as const).map((side) =>
            h(side === 'source' ? TransferList.Source : TransferList.Target, { key: side }, () => [
              h(TransferList.Label, null, () => (side === 'source' ? 'Available' : 'Chosen')),
              h(TransferList.Filter, { 'aria-label': `Filter ${side}` }),
              h(TransferList.List, null, (item: string) =>
                h(TransferList.Item, { key: item, value: item }, () =>
                  h(TransferList.ItemText, null, () => item),
                ),
              ),
              h(TransferList.Empty, null, () => 'No items'),
            ]),
          ),
          h(TransferList.Action, { action: 'moveToTarget' }, () => 'Add'),
          h(TransferList.Action, { action: 'moveAllToSource' }),
        ],
      ),
  },
  {
    name: 'SortableList',
    render: () =>
      h(SortableList.Root, { name: 'steps', defaultValue: ['Mix', 'Bake', 'Cool'] }, () =>
        h(SortableList.List, { 'aria-label': 'Steps' }, (item: string) =>
          h(SortableList.Item, { key: item, value: item }, () => [
            h(SortableList.Handle, null, () =>
              h('svg', { viewBox: '0 0 4 4', 'aria-hidden': true }),
            ),
            h('span', null, item),
            h(SortableList.MoveButton, { to: 'previous' }, () => 'Up'),
            h(SortableList.MoveButton, { to: 'next' }, () => 'Down'),
          ]),
        ),
      ),
  },
  {
    name: 'JsonTreeView',
    render: () =>
      h(
        JsonTreeView.Root,
        { 'aria-label': 'Person', value: { name: 'Ada', tags: ['math', 'logic'] } },
        {
          default: (node: any) =>
            h(JsonTreeView.Item, { node }, () => [
              h(JsonTreeView.ItemContent, null, () => [
                h(JsonTreeView.ItemToggle, null, () => '>'),
                h(JsonTreeView.Key),
                h(JsonTreeView.Value),
                h(JsonTreeView.Count),
              ]),
              h(JsonTreeView.Group),
            ]),
        },
      ),
  },
  {
    name: 'InfiniteScroll',
    render: () =>
      h(InfiniteScroll.Root, { totalCount: 3 }, () => [
        h(InfiniteScroll.Sentinel, { side: 'start' }),
        h(InfiniteScroll.Feed, { 'aria-label': 'Posts' }, () =>
          ['One', 'Two', 'Three'].map((title, index) =>
            h(
              InfiniteScroll.Article,
              { key: title, index, 'aria-labelledby': `post-${index}` },
              () => h('h3', { id: `post-${index}` }, title),
            ),
          ),
        ),
        h(InfiniteScroll.Sentinel, { side: 'end' }, () => [
          h(InfiniteScroll.Loading, null, () => 'Loading'),
          h(InfiniteScroll.Error, null, () => 'Failed'),
          h(InfiniteScroll.End, null, () => 'The end'),
          h(InfiniteScroll.Trigger, null, () => 'Load more'),
        ]),
      ]),
  },
  {
    name: 'OverflowList',
    render: () =>
      h(OverflowList.Root, { maxVisibleItems: 2, style: { display: 'flex' } }, () => [
        ['One', 'Two', 'Three'].map((value) =>
          h(OverflowList.Item, { key: value, value }, () => value),
        ),
        h(OverflowList.Indicator, null, {
          default: ({ hiddenCount }: { hiddenCount: number }) => `+${hiddenCount}`,
        }),
        h(OverflowList.HiddenItems, null, {
          default: ({ value }: { value: string }) => h('span', value),
        }),
      ]),
  },
  {
    name: 'MaskedInput in a Field',
    render: () =>
      h(Field.Root, null, () => [
        h(Field.Label, null, () => 'Phone number'),
        h(
          MaskedInput.Root,
          { name: 'phone', mask: '(999) 999-9999', defaultValue: '555123' },
          () => [h(MaskedInput.Input), h(MaskedInput.Guide)],
        ),
      ]),
  },
  {
    name: 'CurrencyInput in a Field',
    render: () =>
      h(Field.Root, null, () => [
        h(Field.Label, null, () => 'Price'),
        h(
          CurrencyInput.Root,
          { name: 'price', currency: 'USD', locale: 'en-US', min: '0', defaultValue: '1234.5' },
          () => [h(CurrencyInput.Input)],
        ),
      ]),
  },
  {
    name: 'CurrencyInput with an outside Symbol',
    render: () =>
      h(
        CurrencyInput.Root,
        { currency: 'EUR', locale: 'de-DE', currencyPlacement: 'outside', defaultValue: '-1234.5' },
        () => [h(CurrencyInput.Input), h(CurrencyInput.Symbol)],
      ),
  },
  {
    name: 'TextareaAutosize in a Field',
    render: () =>
      h(Field.Root, null, () => [
        h(Field.Label, null, () => 'Message'),
        h(TextareaAutosize, {
          name: 'message',
          minRows: 2,
          maxRows: 6,
          defaultValue: 'line 1\nline 2\nline 3',
        }),
      ]),
  },
  {
    name: 'WeekCalendar in a Field',
    render: () =>
      h(Field.Root, null, () => [
        h(Field.Label, null, () => 'Reporting week'),
        h(
          WeekCalendar.Root,
          { name: 'week', defaultValue: '2026-11-11', today: '2026-11-11' },
          () => [
            h(WeekCalendar.PrevButton),
            h(WeekCalendar.Heading),
            h(WeekCalendar.NextButton),
            weekGrid(),
          ],
        ),
      ]),
  },
  {
    name: 'WeekPicker in a Field',
    render: () =>
      h(Field.Root, null, () => [
        h(Field.Label, null, () => 'Reporting week'),
        h(
          WeekPicker.Root,
          { name: 'week', defaultValue: '2026-11-11', today: '2026-11-11' },
          () => [
            h(WeekPicker.Trigger, null, () => h(WeekPicker.Value)),
            h(WeekPicker.Portal, null, () =>
              h(WeekPicker.Positioner, null, () =>
                h(WeekPicker.Popup, null, () => [
                  h(WeekPicker.Calendar, null, () => [h(WeekCalendar.Heading), weekGrid()]),
                  h(WeekPicker.Close, null, () => 'Close'),
                ]),
              ),
            ),
          ],
        ),
      ]),
  },
  {
    name: 'ScrollArea',
    render: () =>
      h(ScrollArea.Root, null, () => [
        h(ScrollArea.Viewport, null, () => h(ScrollArea.Content, null, () => 'Vernacular')),
        h(ScrollArea.Scrollbar, null, () => h(ScrollArea.Thumb)),
        h(ScrollArea.Corner),
      ]),
  },
  {
    name: 'Scheduler',
    // The Day view of one hour with one event: the Grid's scoped slot maps the model.
    render: () =>
      h(
        Scheduler.Root,
        {
          defaultView: 'day',
          defaultDate: '2026-11-10',
          today: '2026-11-10',
          now: '2026-11-10T09:10',
          minTime: '09:00',
          maxTime: '10:00',
          events: [STANDUP],
        },
        () => [
          h(Scheduler.Heading),
          h(Scheduler.PrevButton, null, () => 'Previous'),
          h(Scheduler.TodayButton, null, () => 'Today'),
          h(Scheduler.NextButton, null, () => 'Next'),
          h(Scheduler.Grid, null, {
            default: (grid: any) => [
              h(Scheduler.GridHeader, null, () =>
                h(Scheduler.GridRow, null, () => [
                  h(Scheduler.HeaderCell),
                  grid.days.map((day: any) =>
                    h(Scheduler.HeaderCell, { key: day.date, date: day.date }),
                  ),
                ]),
              ),
              h(Scheduler.GridBody, null, () =>
                grid.rows.map((row: any) =>
                  h(Scheduler.GridRow, { key: row.time }, () => [
                    h(Scheduler.RowHeader, { time: row.hourStart ? row.time : undefined }),
                    row.slots.map((slot: any) =>
                      h(Scheduler.Slot, { key: slot.start, start: slot.start }, () =>
                        slot.events.map((segment: any) =>
                          h(
                            Scheduler.Event,
                            { key: segment.id, event: STANDUP, segment },
                            () => STANDUP.title,
                          ),
                        ),
                      ),
                    ),
                  ]),
                ),
              ),
            ],
          }),
        ],
      ),
  },
  { name: 'Select', render: select(false) },
  { name: 'Select (open)', render: select(true) },
  { name: 'Separator', render: () => h(Separator, { orientation: 'vertical' }) },
  {
    name: 'SkipNavLink',
    render: () => [
      h(SkipNavLink, null, () => 'Skip to main content'),
      h('main', { id: 'main-content' }, 'Content'),
    ],
  },
  {
    name: 'Sticky',
    render: () => [
      h(Sticky, null, () => h('a', { href: '/home' }, 'Home')),
      h(Sticky, { side: 'bottom', revealTarget: () => document.body }, () =>
        h('button', { type: 'button' }, 'Buy'),
      ),
    ],
  },
  {
    name: 'SaveBar',
    render: () =>
      h(SaveBar.Root, null, () => [
        h(SaveBar.Bar, null, () => [
          'Unsaved changes',
          h(SaveBar.Discard, null, () => 'Discard'),
          h(SaveBar.Save, null, () => 'Save'),
        ]),
        h(SaveBar.Status),
      ]),
  },
  {
    name: 'TableOfContents',
    render: () =>
      h(TableOfContents.Root, { defaultValue: 'options' }, () =>
        h(TableOfContents.List, null, () => [
          h(TableOfContents.Item, null, () => [
            h(TableOfContents.Link, { href: '#install' }, () => 'Install'),
            h(TableOfContents.List, null, () =>
              h(TableOfContents.Item, null, () =>
                h(TableOfContents.Link, { href: '#options' }, () => 'Options'),
              ),
            ),
          ]),
          h(TableOfContents.Item, null, () =>
            h(TableOfContents.Link, { href: '#usage' }, () => 'Usage'),
          ),
        ]),
      ),
  },
  {
    name: 'Header',
    render: () =>
      h(Header.Root, null, () => [
        h(Header.Row, { scrollPolicy: 'static' }, () => 'Free shipping'),
        h(Header.Row, null, () => h('a', { href: '/home' }, 'Shop')),
        h(Header.Row, { scrollPolicy: 'hide' }, () => 'Departments'),
      ]),
  },
  {
    name: 'Repeater',
    render: () =>
      h(Repeater.Root, { name: 'lines', defaultValue: ['a', 'b'] }, () => [
        h(Repeater.List, null, (line: string) =>
          h(Repeater.Item, { value: line }, () => [
            h(Repeater.Handle),
            h('span', null, line),
            h(Repeater.MoveButton, { to: 'next' }, () => 'Down'),
            h(Repeater.Remove),
          ]),
        ),
        h(Repeater.Add, null, () => 'Add line'),
        h(Repeater.Undo, null, () => 'Undo remove'),
      ]),
  },
  {
    name: 'RollingNumber',
    render: () =>
      h('p', null, [
        h(RollingNumber, {
          value: 1234.5,
          locale: 'en-US',
          format: { style: 'currency', currency: 'USD' },
          announce: true,
        }),
      ]),
  },
  {
    name: 'Stories',
    render: () => [
      h(Stories.Root, { count: 2, defaultPlaying: false, 'aria-label': 'Lisbon' }, () => [
        h(Stories.Progress, null, () => [
          h(Stories.ProgressSegment, { index: 0 }),
          h(Stories.ProgressSegment, { index: 1 }),
        ]),
        h(Stories.AutoplayControl),
        h(Stories.MuteButton),
        h(Stories.Viewport, null, () => [
          h(Stories.Item, { index: 0 }, () => 'Harbour'),
          h(Stories.Item, { index: 1 }, () => 'Tram'),
        ]),
        h(Stories.Previous),
        h(Stories.Next),
      ]),
    ],
  },
  {
    name: 'DrillDownMenu',
    render: () =>
      h(DrillDownMenu.Root, { 'aria-label': 'All departments', defaultPath: ['men'] }, () =>
        h(DrillDownMenu.Viewport, null, () => [
          h(DrillDownMenu.Level, null, () =>
            h(DrillDownMenu.List, null, () => [
              h(DrillDownMenu.Item, null, () =>
                h(DrillDownMenu.Trigger, { value: 'men' }, () => 'Men'),
              ),
              h(DrillDownMenu.Item, null, () =>
                h(DrillDownMenu.Link, { href: '#women' }, () => 'Women'),
              ),
            ]),
          ),
          h(DrillDownMenu.Level, { value: 'men' }, () => [
            h(DrillDownMenu.Back, null, () => 'All departments'),
            h(DrillDownMenu.Title, null, () => 'Men'),
            h(DrillDownMenu.List, null, () =>
              h(DrillDownMenu.Item, null, () =>
                h(DrillDownMenu.Link, { href: '#men', active: true }, () => 'All Men'),
              ),
            ),
          ]),
        ]),
      ),
  },
  {
    name: 'LoadingOverlay',
    render: () =>
      h(LoadingOverlay.Root, { loading: true }, () => [
        h(LoadingOverlay.Content, null, () => 'Saved addresses'),
        h(LoadingOverlay.Overlay, null, () => 'Saving'),
      ]),
  },
  {
    name: 'ZoomableView',
    render: () =>
      h(ZoomableView.Root, { defaultZoom: 2 }, () => [
        h(ZoomableView.Viewport, null, () => [
          h(ZoomableView.Content, null, () => 'Map of the valley'),
        ]),
        h(ZoomableView.ZoomIn, null, () => '+'),
        h(ZoomableView.ZoomOut, null, () => '-'),
        h(ZoomableView.Reset, null, () => 'Fit'),
        h(ZoomableView.Pan, { direction: 'up' }, () => 'Up'),
        h(ZoomableView.Value),
      ]),
  },
  {
    name: 'LiveAnnouncer',
    render: () => h(LiveAnnouncer),
  },
  {
    name: 'VisuallyHidden',
    render: () =>
      h('button', { type: 'button' }, [
        h('span', { 'aria-hidden': 'true' }, '\u2699'),
        h(VisuallyHidden, null, () => 'Settings'),
      ]),
  },
  { name: 'Slider', render: slider('center') },
  {
    name: 'Slider (disabled)',
    render: () =>
      h(Slider.Root, { defaultValue: 25, disabled: true }, () =>
        h(Slider.Control, null, () =>
          h(Slider.Track, null, () => [h(Slider.Indicator), h(Slider.Thumb)]),
        ),
      ),
  },
  // The edge-aligned thumbs render the pre-hydration script with the last thumb.
  { name: 'Slider (edge, pre-hydration script)', render: slider('edge') },
  {
    name: 'Switch',
    render: () =>
      h('label', null, [h(Switch.Root, { defaultChecked: true }, () => h(Switch.Thumb)), 'Wi-Fi']),
  },
  { name: 'Tabs', render: tabs(false) },
  // The indicator renders the pre-hydration script after it.
  { name: 'Tabs (pre-hydration script)', render: tabs(true) },
  {
    name: 'Toast',
    render: () => h(Toast.Provider, null, () => h(Toast.Portal, null, () => h(Toast.Viewport))),
  },
  {
    name: 'Listbox',
    render: () =>
      h(Listbox.Root, { 'aria-label': 'Fruits', defaultValue: 'banana', name: 'fruit' }, () => [
        h(Listbox.Group, null, () => [
          h(Listbox.GroupLabel, null, () => 'Fruit'),
          ...['apple', 'banana'].map((value) =>
            h(Listbox.Item, { key: value, value }, () => [
              h(Listbox.ItemText, null, () => value),
              h(Listbox.ItemIndicator),
            ]),
          ),
        ]),
        h(Listbox.Separator),
        h(Listbox.Item, { value: 'cherry', disabled: true }, () => 'cherry'),
      ]),
  },
  {
    name: 'Carousel',
    render: () =>
      h(Carousel.Root, { 'aria-label': 'Featured', defaultValue: 1, autoplay: true }, () => [
        h(Carousel.AutoplayControl),
        h(Carousel.Previous),
        h(Carousel.Next),
        h(Carousel.Viewport, { renderBeforeHydration: true }, () =>
          [0, 1, 2].map((index) => h(Carousel.Slide, { key: index }, () => `Slide ${index + 1}`)),
        ),
        h(Carousel.TabList, null, () =>
          [0, 1, 2].map((page) => h(Carousel.Tab, { key: page, page })),
        ),
        h(Carousel.Value),
      ]),
  },
  {
    name: 'Splitter',
    render: () =>
      h(Splitter.Root, { style: { width: '600px', height: '200px' } }, () => [
        h(Splitter.Panel, {
          value: 'nav',
          defaultSize: '200px',
          minSize: '120px',
          'aria-label': 'Navigation',
        }),
        h(Splitter.Separator),
        h(Splitter.Panel, { value: 'main', minSize: 20, 'aria-label': 'Main' }, () =>
          h(
            Splitter.Root,
            { orientation: 'vertical', defaultValue: { top: 70, bottom: 30 } },
            () => [
              h(Splitter.Panel, { value: 'top', 'aria-label': 'Editor' }),
              h(Splitter.Separator, { 'aria-label': 'Resize terminal', primaryPanel: 'after' }),
              h(Splitter.Panel, { value: 'bottom', collapsible: true, minSize: 10 }),
            ],
          ),
        ),
        h(Splitter.Separator),
        h(Splitter.Panel, {
          value: 'aside',
          collapsible: true,
          minSize: 15,
          'aria-label': 'Aside',
        }),
      ]),
  },
  {
    name: 'Breadcrumb',
    render: () =>
      h(Breadcrumb.Root, null, () =>
        h(Breadcrumb.List, null, () =>
          h(
            Breadcrumb.Collection,
            {
              items: ['Home', 'Docs', 'Components', 'Navigation', 'Breadcrumb'],
              maxItems: 4,
              itemsAfterCollapse: 2,
            },
            {
              default: (entry: any) => [
                (entry.type === 'ellipsis' ? entry.start === 0 : entry.first)
                  ? null
                  : h(Breadcrumb.Separator),
                h(Breadcrumb.Item, null, () =>
                  entry.type === 'ellipsis'
                    ? h(Menu.Root, null, () => [
                        h(Menu.Trigger, { 'aria-label': entry.label }, () =>
                          h(Breadcrumb.Ellipsis),
                        ),
                        h(Menu.Portal, null, () =>
                          h(Menu.Positioner, null, () =>
                            h(Menu.Popup, null, () =>
                              entry.items.map((label: string) =>
                                h(Menu.LinkItem, { key: label, href: `/${label}` }, () => label),
                              ),
                            ),
                          ),
                        ),
                      ])
                    : entry.last
                      ? h(Breadcrumb.Page, null, () => entry.item)
                      : h(Breadcrumb.Link, { href: `/${entry.item}` }, () => entry.item),
                ),
              ],
            },
          ),
        ),
      ),
  },
  {
    name: 'Pagination',
    render: () =>
      h(Pagination.Root, { totalPages: 10, defaultValue: 5 }, () => [
        h(Pagination.Previous),
        h(Pagination.Collection, null, {
          default: (entry: any) =>
            entry.type === 'page'
              ? h(Pagination.Item, { key: entry.key, value: entry.value }, () => entry.value)
              : h(Pagination.Ellipsis, { key: entry.key }),
        }),
        h(Pagination.Next),
        h(Pagination.Value),
        h(Pagination.PageSize),
        h(Pagination.Status),
      ]),
  },
  {
    name: 'Rating',
    render: () =>
      h(
        Rating.Root,
        { 'aria-label': 'Rating', defaultValue: 2.5, step: 0.5, name: 'rating' },
        () => [
          ...[1, 2, 3, 4, 5].map((value) => h(Rating.Item, { key: value, value }, () => '★')),
          h(Rating.Value),
          h(Rating.Clear),
        ],
      ),
  },
  {
    name: 'Rating in a Field',
    render: () =>
      h(Field.Root, { name: 'stay' }, () => [
        h(Field.Label, null, () => 'Rate your stay'),
        h(Rating.Root, null, () =>
          [1, 2, 3, 4, 5].map((value) => h(Rating.Item, { key: value, value }, () => '★')),
        ),
      ]),
  },
  {
    name: 'RatingDisplay',
    render: () =>
      h(RatingDisplay.Root, { value: 4.3 }, () =>
        [1, 2, 3, 4, 5].map((index) => h(RatingDisplay.Item, { key: index, index }, () => '★')),
      ),
  },
  {
    name: 'FileUpload',
    render: () =>
      h(
        FileUpload.Root,
        {
          name: 'files',
          multiple: true,
          defaultValue: [new File(['a'], 'report.pdf', { type: 'application/pdf' })],
        },
        () => [
          h(FileUpload.Dropzone, null, () => [
            'Drag files here',
            h(FileUpload.Trigger, null, () => 'Browse'),
          ]),
          h(FileUpload.List, null, (file: File) =>
            h(FileUpload.Item, { file }, () => [
              h(FileUpload.ItemPreview),
              h(FileUpload.ItemName),
              h(FileUpload.ItemSize),
              h(FileUpload.ItemRemove),
            ]),
          ),
          h(FileUpload.List, { rejected: true }, (file: File) =>
            h(FileUpload.Item, { file }, () => [
              h(FileUpload.ItemName),
              h(FileUpload.ItemError),
              h(FileUpload.ItemRemove),
            ]),
          ),
          h(FileUpload.Clear),
        ],
      ),
  },
  {
    name: 'ColorPicker',
    render: () =>
      h(
        ColorPicker.Root,
        { 'aria-label': 'Background', defaultValue: '#6699cc', name: 'color', locale: 'en-US' },
        () => [
          h(ColorPicker.Area, null, () => h(ColorPicker.AreaThumb)),
          h(ColorPicker.ChannelSlider, { channel: 'hue' }, () => h(ColorPicker.ChannelSliderThumb)),
          h(ColorPicker.ChannelSlider, { channel: 'alpha' }, () =>
            h(ColorPicker.ChannelSliderThumb),
          ),
          h(ColorPicker.Wheel, null, () => h(ColorPicker.WheelThumb)),
          h(ColorPicker.Input),
          h(ColorPicker.ChannelInput, { channel: 'red' }),
          h(ColorPicker.Swatch),
          h(ColorPicker.Value),
          h(ColorPicker.EyeDropper),
          h(ColorSwatchPicker.Root, { 'aria-label': 'Presets' }, () =>
            ['#ff0000', '#6699cc'].map((value) => h(ColorSwatchPicker.Item, { key: value, value })),
          ),
        ],
      ),
  },
  {
    name: 'ColorPicker popup',
    render: () =>
      h(
        ColorPicker.Root,
        { 'aria-label': 'Background', defaultValue: '#6699cc', defaultOpen: true },
        () => [
          h(ColorPicker.Trigger, null, () => h(ColorPicker.Swatch)),
          h(ColorPicker.Portal, null, () =>
            h(ColorPicker.Positioner, null, () =>
              h(ColorPicker.Popup, null, () => [
                h(ColorPicker.Area, null, () => h(ColorPicker.AreaThumb)),
                h(ColorPicker.Input),
                h(ColorPicker.Close, null, () => 'Done'),
              ]),
            ),
          ),
        ],
      ),
  },
  {
    name: 'ColorSwatch',
    render: () => h(ColorSwatch.Root, { color: '#6699cc80', locale: 'en-US' }),
  },
  {
    name: 'ColorSwatchPicker',
    render: () =>
      h(
        ColorSwatchPicker.Root,
        { 'aria-label': 'Presets', defaultValue: '#00ff00', name: 'preset' },
        () =>
          ['#ff0000', '#00ff00', '#0000ff'].map((value) =>
            h(ColorSwatchPicker.Item, { key: value, value }),
          ),
      ),
  },
  {
    name: 'Tree',
    render: () =>
      h(
        Tree.Root,
        {
          'aria-label': 'Files',
          defaultValue: 'intro',
          defaultExpanded: ['docs'],
          name: 'file',
        },
        () => [...treeNodes(Tree, ['docs', 'readme']), h(Tree.Empty, null, () => 'No files')],
      ),
  },
  { name: 'TreeSelect', render: treeSelect(false) },
  { name: 'TreeSelect (open)', render: treeSelect(true) },
  { name: 'Cascader', render: cascader(false) },
  { name: 'Cascader (open)', render: cascader(true) },
  {
    name: 'Cascader inline',
    render: () =>
      h(Cascader.Root, cascaderData, () => [
        h(Cascader.Label, null, () => 'Location'),
        cascaderColumns(),
      ]),
  },
  {
    name: 'EmojiPicker',
    render: () =>
      h(
        EmojiPicker.Root,
        { data: emojiFixture, emojiVersion: 15, columns: 6, virtualized: false },
        () => [
          h(EmojiPicker.Search),
          h(EmojiPicker.SkinTone, null, () => h(EmojiPicker.SkinToneItem, { value: 'dark' })),
          h(EmojiPicker.Viewport, null, () => [
            h(EmojiPicker.Empty, null, () => 'No emoji'),
            h(EmojiPicker.List),
          ]),
        ],
      ),
  },
  {
    name: 'GridList',
    render: () =>
      h(
        GridList.Root,
        { 'aria-label': 'Files', selectable: true, defaultValue: 'notes', allowMove: true },
        () => [
          h(GridList.Group, null, () => [
            h(GridList.GroupLabel, null, () => 'Recent'),
            ...['report', 'notes'].map((value) =>
              h(GridList.Item, { key: value, value }, () =>
                h(GridList.ItemContent, null, () => [
                  h(GridList.ItemIndicator, { keepMounted: true }, () => '*'),
                  h(GridList.ItemHandle, null, () => '::'),
                  h(GridList.ItemText, null, () => value),
                  h(GridList.ItemDescription, null, () => `About ${value}`),
                  h('button', { type: 'button' }, 'Share'),
                ]),
              ),
            ),
          ]),
          h(GridList.Empty, null, () => 'No files'),
        ],
      ),
  },
  {
    name: 'DataTable',
    render: () =>
      h(
        DataTable.Root,
        { grid: true, selectable: true, multiple: true, defaultValue: ['ada'] },
        () => [
          h(DataTable.Caption, null, () => 'Members'),
          h(DataTable.Header, null, () =>
            h(DataTable.Row, null, () => [
              h(DataTable.ColumnHeader, null, () =>
                h(DataTable.SelectAllCheckbox, null, () =>
                  h(DataTable.CheckboxIndicator, { keepMounted: true }, () => '-'),
                ),
              ),
              h(DataTable.ColumnHeader, { column: 'name' }, () =>
                h(DataTable.SortTrigger, null, () => [
                  'Name',
                  h(DataTable.SortIndicator, null, () => '^'),
                ]),
              ),
              h(DataTable.ColumnHeader, null, () => 'Role'),
            ]),
          ),
          h(DataTable.Body, null, () => [
            ...['ada', 'grace'].map((value) =>
              h(DataTable.Row, { key: value, value }, () => [
                h(DataTable.Cell, null, () =>
                  h(DataTable.RowCheckbox, null, () =>
                    h(DataTable.CheckboxIndicator, null, () => '*'),
                  ),
                ),
                h(DataTable.RowHeader, null, () => value),
                h(DataTable.Cell, null, () => h('button', { type: 'button' }, 'Edit')),
              ]),
            ),
            h(DataTable.Empty, null, () => h(DataTable.Cell, { colSpan: 3 }, () => 'No members')),
          ]),
        ],
      ),
  },
  {
    name: 'Treegrid',
    render: () =>
      h(
        Treegrid.Root,
        {
          items: ['src', 'docs'],
          getItemChildren: (value: string) => (value === 'src' ? ['app'] : undefined),
          defaultExpanded: ['src'],
          selectable: true,
          multiple: true,
          cascade: true,
        },
        () => [
          h(Treegrid.Caption, null, () => 'Files'),
          h(Treegrid.Header, null, () =>
            h(Treegrid.Row, null, () => [
              h(Treegrid.ColumnHeader, { column: 'name' }, () =>
                h(Treegrid.SortTrigger, null, () => [
                  'Name',
                  h(Treegrid.SortIndicator, null, () => '^'),
                ]),
              ),
              h(Treegrid.ColumnHeader, null, () => 'Size'),
            ]),
          ),
          h(Treegrid.Body, null, (row: { value: string }, _index: number) =>
            h(Treegrid.Row, { row, label: row.value }, () => [
              h(Treegrid.RowHeader, null, () => [
                h(Treegrid.RowToggle, { keepMounted: true }, () => '>'),
                h(Treegrid.RowCheckbox, null, () => h(Treegrid.CheckboxIndicator, null, () => '*')),
                row.value,
              ]),
              h(Treegrid.Cell, null, () => h('button', { type: 'button' }, 'Open')),
            ]),
          ),
        ],
      ),
  },
  {
    name: 'Stepper',
    render: () =>
      h(Stepper.Root, { pattern: 'tabs', defaultValue: 'shipping' }, () => [
        h(Stepper.List, { 'aria-label': 'Checkout' }, () =>
          ['address', 'shipping'].map((value) =>
            h(Stepper.Item, { key: value, value }, () => [
              h(Stepper.Trigger, null, () => [
                h(Stepper.Indicator),
                h(Stepper.Title, null, () => value),
                h(Stepper.Description, null, () => `About ${value}`),
              ]),
              h(Stepper.Separator),
            ]),
          ),
        ),
        ...['address', 'shipping'].map((value) =>
          h(Stepper.Panel, { key: value, value }, () => `${value} details`),
        ),
        h(Stepper.Previous, null, () => 'Back'),
        h(Stepper.Next, null, () => 'Continue'),
        h(Stepper.Value),
      ]),
  },
  {
    name: 'TagsInput',
    render: () =>
      h(Field.Root, null, () => [
        h(Field.Label, null, () => 'Topics'),
        h(TagsInput.Root, { defaultValue: ['react', 'vue'], name: 'topics' }, () => [
          h(TagsInput.List, null, () =>
            ['react', 'vue'].map((value) =>
              h(TagsInput.Tag, { key: value, value }, () =>
                h(TagsInput.TagContent, null, () => [
                  h(TagsInput.TagText),
                  h(TagsInput.TagEditInput),
                  h(TagsInput.TagRemove, null, () => 'x'),
                ]),
              ),
            ),
          ),
          h(TagsInput.Input),
          h(TagsInput.Clear, { 'aria-label': 'Clear all' }, () => 'Clear'),
        ]),
      ]),
  },
  {
    name: 'TagGroup',
    render: () =>
      h(
        TagGroup.Root,
        { 'aria-label': 'Filters', selectable: true, defaultValue: 'bug', onRemove: () => {} },
        () => [
          ...['open', 'bug'].map((value) =>
            h(TagGroup.Tag, { key: value, value }, () =>
              h(TagGroup.TagContent, null, () => [
                h(TagGroup.TagText, null, () => value),
                h(TagGroup.TagRemove, null, () => 'x'),
              ]),
            ),
          ),
          h(TagGroup.Empty, null, () => 'No filters'),
        ],
      ),
  },
  {
    name: 'Editable',
    render: () =>
      h(Field.Root, null, () => [
        h(Field.Label, null, () => 'Display name'),
        h(Editable.Root, { defaultValue: 'Jane Doe', name: 'displayName' }, () => [
          h(Editable.Preview),
          h(Editable.Input),
          h(Editable.EditTrigger, null, () => 'Edit'),
          h(Editable.SubmitTrigger, null, () => 'Save'),
          h(Editable.CancelTrigger, null, () => 'Cancel'),
        ]),
      ]),
  },
  {
    name: 'Editable (editing)',
    render: () =>
      h(Field.Root, null, () => [
        h(Field.Label, null, () => 'Display name'),
        h(Editable.Root, { defaultValue: 'Jane Doe', defaultEditing: true }, () => [
          h(Editable.Preview),
          h(Editable.Input),
          h(Editable.SubmitTrigger, null, () => 'Save'),
          h(Editable.CancelTrigger, null, () => 'Cancel'),
        ]),
      ]),
  },
  { name: 'SignaturePad', render: signaturePad('png') },
  { name: 'SignaturePad (svg)', render: signaturePad('svg') },
  {
    name: 'FocusTrap',
    render: () =>
      h(FocusTrap, { modal: false }, () => [
        h('input', { 'aria-label': 'Name' }),
        h('button', { type: 'button' }, 'Close'),
      ]),
  },
  {
    name: 'FocusTrap (inactive)',
    render: () =>
      h(FocusTrap, { defaultActive: false }, () => [h('button', { type: 'button' }, 'Close')]),
  },
  {
    name: 'Calendar',
    render: () =>
      h(
        Calendar.Root,
        { 'aria-label': 'Date', today: '2026-11-07', defaultValue: '2026-11-12', name: 'date' },
        () => calendarParts(Calendar),
      ),
  },
  {
    name: 'RangeCalendar',
    render: () =>
      h(
        RangeCalendar.Root,
        {
          'aria-label': 'Stay',
          today: '2026-11-07',
          defaultValue: { start: '2026-11-10', end: '2026-11-14' },
          name: 'stay',
        },
        () => calendarParts(RangeCalendar),
      ),
  },
  {
    name: 'Calendar (month view)',
    render: () =>
      h(
        Calendar.Root,
        {
          'aria-label': 'Date',
          today: '2026-11-07',
          defaultValue: '2026-11-12',
          defaultView: 'month',
        },
        () => [...calendarParts(Calendar), h(Calendar.ViewTrigger), monthGrid(Calendar)],
      ),
  },
  {
    name: 'MonthCalendar',
    render: () =>
      h(
        MonthCalendar.Root,
        { 'aria-label': 'Month', today: '2026-11-07', defaultValue: '2026-11', name: 'month' },
        () => monthParts(MonthCalendar),
      ),
  },
  {
    name: 'MonthRangeCalendar',
    render: () =>
      h(
        MonthRangeCalendar.Root,
        {
          'aria-label': 'Months',
          today: '2026-11-07',
          defaultValue: { start: '2026-01', end: '2026-03' },
          name: 'months',
        },
        () => monthParts(MonthRangeCalendar as typeof MonthCalendar),
      ),
  },
  {
    name: 'YearCalendar',
    render: () =>
      h(
        YearCalendar.Root,
        {
          'aria-label': 'Year',
          today: '2026-11-07',
          defaultValue: '2026',
          name: 'year',
          max: '2026',
        },
        () => yearParts(YearCalendar),
      ),
  },
  {
    name: 'YearRangeCalendar',
    render: () =>
      h(
        YearRangeCalendar.Root,
        {
          'aria-label': 'Years',
          today: '2026-11-07',
          defaultValue: { start: '2020', end: '2026' },
          name: 'years',
        },
        () => yearParts(YearRangeCalendar as typeof YearCalendar),
      ),
  },
  {
    name: 'MonthField',
    render: () =>
      h(
        MonthField.Root,
        { 'aria-label': 'Expiry', defaultValue: '2026-11', name: 'expiry', autoComplete: 'cc-exp' },
        () => [h(MonthField.Input), h(MonthField.Clear)],
      ),
  },
  {
    name: 'YearField',
    render: () =>
      h(YearField.Root, { 'aria-label': 'Year', defaultValue: '2026', name: 'year' }, () =>
        h(YearField.Input),
      ),
  },
  {
    name: 'MonthPicker',
    render: () => unitPicker(MonthPicker, () => monthParts(MonthCalendar), '2026-11'),
  },
  {
    name: 'MonthRangePicker',
    render: () =>
      unitRangePicker(MonthRangePicker, () => monthParts(MonthCalendar), {
        start: '2026-01',
        end: '2026-03',
      }),
  },
  {
    name: 'Sidebar',
    render: () => [
      h(Sidebar.Root, { drawerQuery: null }, () => [
        h(Sidebar.Trigger),
        h(Sidebar.Panel, null, () => [
          h(Sidebar.Header, null, () => 'Acme'),
          h(Sidebar.Content, null, () =>
            h(Sidebar.Nav, { 'aria-label': 'Main' }, () =>
              h(Sidebar.Group, null, () => [
                h(Sidebar.GroupLabel, null, () => 'Platform'),
                h(Sidebar.GroupTrigger, null, () => 'Toggle'),
                h(Sidebar.GroupContent, null, () =>
                  h(Sidebar.Menu, null, () => [
                    h(Sidebar.MenuItem, null, () => [
                      h(Sidebar.MenuButton, { href: '#home', active: true }, () =>
                        h(Sidebar.MenuLabel, null, () => 'Home'),
                      ),
                      h(Sidebar.MenuBadge, null, () => '3'),
                      h(Sidebar.MenuAction, null, () => 'More'),
                    ]),
                    h(Sidebar.MenuItem, { defaultOpen: true }, () => [
                      h(Sidebar.SubmenuTrigger, null, () =>
                        h(Sidebar.MenuLabel, null, () => 'Settings'),
                      ),
                      h(Sidebar.Submenu, null, () =>
                        h(Sidebar.Menu, null, () =>
                          h(Sidebar.MenuItem, null, () =>
                            h(Sidebar.MenuButton, { href: '#profile' }, () =>
                              h(Sidebar.MenuLabel, null, () => 'Profile'),
                            ),
                          ),
                        ),
                      ),
                    ]),
                  ]),
                ),
              ]),
            ),
          ),
          h(Sidebar.Footer, null, () => 'Account'),
          h(Sidebar.Close),
        ]),
        h(Sidebar.ResizeHandle),
      ]),
      h('p', null, 'after'),
    ],
  },
  {
    name: 'TimePicker',
    render: () =>
      h(
        TimePicker.Root,
        { locale: 'en-US', now: '09:00', defaultValue: '09:30', name: 'start', defaultOpen: true },
        () => [
          h(TimePicker.Control, { 'aria-label': 'Start time' }, () => [
            h(TimePicker.Input),
            h(TimePicker.Clear),
            h(TimePicker.Trigger, null, () => 'Open'),
          ]),
          h(TimePicker.Portal, null, () =>
            h(TimePicker.Positioner, null, () =>
              h(TimePicker.Popup, null, () => [
                h(TimePicker.Preset, { value: '12:00' }, () => 'Noon'),
                h(TimePicker.List, { step: 3600 }),
                h(TimePicker.Close, null, () => 'Close'),
              ]),
            ),
          ),
        ],
      ),
  },
  {
    name: 'TimeRangePicker',
    render: () =>
      h(
        TimeRangePicker.Root,
        {
          locale: 'en-US',
          now: '09:00',
          defaultValue: { start: '09:00', end: '17:00' },
          name: 'shift',
          defaultOpen: true,
        },
        () => [
          h(TimeRangePicker.Control, { 'aria-label': 'Shift' }, () => [
            h(TimeRangePicker.Input, { type: 'start' }),
            h(TimeRangePicker.Separator, null, () => '–'),
            h(TimeRangePicker.Input, { type: 'end' }),
            h(TimeRangePicker.Clear),
            h(TimeRangePicker.Trigger, null, () => 'Open'),
          ]),
          h(TimeRangePicker.Portal, null, () =>
            h(TimeRangePicker.Positioner, null, () =>
              h(TimeRangePicker.Popup, null, () => [
                h(TimeRangePicker.List, { step: 3600 }),
                h(TimeRangePicker.Close, null, () => 'Close'),
              ]),
            ),
          ),
        ],
      ),
  },
  {
    name: 'YearPicker',
    render: () => unitPicker(YearPicker as any, () => yearParts(YearCalendar), '2026'),
  },
  {
    name: 'YearRangePicker',
    render: () =>
      unitRangePicker(YearRangePicker as any, () => yearParts(YearCalendar), {
        start: '2020',
        end: '2026',
      }),
  },
  {
    name: 'DateField',
    render: () =>
      h(
        DateField.Root,
        { 'aria-label': 'Birthday', defaultValue: '2026-11-07', name: 'birthday' },
        () => [h(DateField.Input), h(DateField.Clear)],
      ),
  },
  {
    name: 'DurationField',
    render: () =>
      h(
        DurationField.Root,
        { 'aria-label': 'Length', defaultValue: 'PT1H30M', name: 'length' },
        () =>
          h(DurationField.Input, null, ({ segments }: any) =>
            segments.map((segment: any) =>
              h(DurationField.Segment, { key: segment.index, segment }),
            ),
          ),
      ),
  },
  {
    name: 'TimeField',
    render: () =>
      h(TimeField.Root, { 'aria-label': 'Alarm', defaultValue: '14:30', name: 'alarm' }, () =>
        h(TimeField.Input, null, ({ segments }: any) =>
          segments.map((segment: any) => h(TimeField.Segment, { key: segment.index, segment })),
        ),
      ),
  },
  {
    name: 'DatePicker',
    render: () =>
      h(
        DatePicker.Root,
        { today: '2026-11-07', defaultValue: '2026-11-12', name: 'date', defaultOpen: true },
        () => [
          h(DatePicker.Control, { 'aria-label': 'Date' }, () => [
            h(DatePicker.Input),
            h(DatePicker.Clear),
            h(DatePicker.Trigger, null, () => 'Open'),
          ]),
          h(DatePicker.Portal, null, () =>
            h(DatePicker.Positioner, null, () =>
              h(DatePicker.Popup, null, () => [
                h(DatePicker.Calendar, null, () => calendarParts(Calendar)),
                h(DatePicker.Preset, { value: '2026-11-20' }, () => 'Later'),
                h(DatePicker.Close, null, () => 'Close'),
              ]),
            ),
          ),
        ],
      ),
  },
  {
    name: 'DateRangePicker',
    render: () =>
      h(
        DateRangePicker.Root,
        {
          today: '2026-11-07',
          defaultValue: { start: '2026-11-10', end: '2026-11-14' },
          name: 'stay',
          defaultOpen: true,
        },
        () => [
          h(DateRangePicker.Control, { 'aria-label': 'Stay' }, () => [
            h(DateRangePicker.Input, { type: 'start' }),
            h(DateRangePicker.Separator, null, () => '–'),
            h(DateRangePicker.Input, { type: 'end' }),
            h(DateRangePicker.Clear),
            h(DateRangePicker.Trigger, null, () => 'Open'),
          ]),
          h(DateRangePicker.Portal, null, () =>
            h(DateRangePicker.Positioner, null, () =>
              h(DateRangePicker.Popup, null, () =>
                h(DateRangePicker.Calendar, null, () => calendarParts(Calendar)),
              ),
            ),
          ),
        ],
      ),
  },
  {
    name: 'DateTimeField',
    render: () =>
      h(DateTimeField.Root, { 'aria-label': 'Meeting', name: 'meeting' }, () =>
        h(DateTimeField.Input),
      ),
  },
  { name: 'Toggle', render: () => h(Toggle, { 'aria-label': 'Favorite' }, () => '*') },
  {
    name: 'ToggleGroup',
    render: () =>
      h(ToggleGroup, { defaultValue: ['left'] }, () =>
        ['left', 'center'].map((value) =>
          h(Toggle, { key: value, value, 'aria-label': value }, () => value),
        ),
      ),
  },
  {
    name: 'Toolbar',
    render: () =>
      h(Toolbar.Root, null, () => [
        h(Toolbar.Group, null, () => [
          h(Toolbar.Button, null, () => 'Bold'),
          h(Toolbar.Button, null, () => 'Italic'),
        ]),
        h(Toolbar.Separator),
        h(Toolbar.Link, { href: '#' }, () => 'Edited 51m ago'),
        h(Toolbar.Input, { defaultValue: 'Note' }),
      ]),
  },
  { name: 'Tooltip', render: tooltip(false) },
  { name: 'Tooltip (open)', render: tooltip(true) },
  { name: 'TruncatedText', render: truncatedText(false) },
  { name: 'TruncatedText (open)', render: truncatedText(true) },
  { name: 'Tour', render: tour(false) },
  { name: 'Tour (open)', render: tour(true) },
]
