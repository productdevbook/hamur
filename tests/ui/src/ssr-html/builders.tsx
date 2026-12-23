import { Accordion } from '@base-ui/react/accordion'
import { AlertDialog } from '@base-ui/react/alert-dialog'
import { AlphabetIndex } from '@base-ui/react/alphabet-index'
import { Autocomplete } from '@base-ui/react/autocomplete'
import { Avatar } from '@base-ui/react/avatar'
import { Breadcrumb } from '@base-ui/react/breadcrumb'
import { Button } from '@base-ui/react/button'
import { Cascader } from '@base-ui/react/cascader'
import { Checkbox } from '@base-ui/react/checkbox'
import { Clipboard } from '@base-ui/react/clipboard'
import { CheckboxGroup } from '@base-ui/react/checkbox-group'
import { Collapsible } from '@base-ui/react/collapsible'
import { CurrencyInput } from '@base-ui/react/currency-input'
import { DateField } from '@base-ui/react/date-field'
import { DateTimeField } from '@base-ui/react/date-time-field'
import { DurationField } from '@base-ui/react/duration-field'
import { Combobox } from '@base-ui/react/combobox'
import { Composite } from '@base-ui/react/composite'
import { ContextMenu } from '@base-ui/react/context-menu'
import { CSPProvider } from '@base-ui/react/csp-provider'
import { Dialog } from '@base-ui/react/dialog'
import { DirectionProvider, useDirection } from '@base-ui/react/direction-provider'
import { Drawer } from '@base-ui/react/drawer'
import { Editable } from '@base-ui/react/editable'
import { Field } from '@base-ui/react/field'
import { FileUpload } from '@base-ui/react/file-upload'
import { ImageCropper } from '@base-ui/react/image-cropper'
import { InfiniteScroll } from '@base-ui/react/infinite-scroll'
import { FloatingPanel } from '@base-ui/react/floating-panel'
import { FocusTrap } from '@base-ui/react/focus-trap'
import { Fieldset } from '@base-ui/react/fieldset'
import { Form } from '@base-ui/react/form'
import { Input } from '@base-ui/react/input'
import { Menu } from '@base-ui/react/menu'
import { MonthField } from '@base-ui/react/month-field'
import { Menubar } from '@base-ui/react/menubar'
import { MentionInput } from '@base-ui/react/mention-input'
import { TokenField } from '@base-ui/react/token-field'
import { NavigationMenu } from '@base-ui/react/navigation-menu'
import { Meter } from '@base-ui/react/meter'
import { MeterGroup } from '@base-ui/react/meter-group'
import { OTPField } from '@base-ui/react/otp-field'
import { MaskedInput } from '@base-ui/react/masked-input'
import { PaymentCard } from '@base-ui/react/payment-card'
import { Pagination } from '@base-ui/react/pagination'
import { PasswordInput } from '@base-ui/react/password-input'
import { Popconfirm } from '@base-ui/react/popconfirm'
import { Popover } from '@base-ui/react/popover'
import { Presence } from '@base-ui/react/presence'
import { PreviewCard } from '@base-ui/react/preview-card'
import { Progress } from '@base-ui/react/progress'
import { QrCode } from '@base-ui/react/qr-code'
import { AgentAvatar } from '@base-ui/react/agent-avatar'
import { ProgressGroup } from '@base-ui/react/progress-group'
import { Radio } from '@base-ui/react/radio'
import { RadioGroup } from '@base-ui/react/radio-group'
import { Rating } from '@base-ui/react/rating'
import { RatingDisplay } from '@base-ui/react/rating-display'
import { Scheduler } from '@base-ui/react/scheduler'
import { ScrollArea } from '@base-ui/react/scroll-area'
import { SegmentGroup } from '@base-ui/react/segment-group'
import { SearchField } from '@base-ui/react/search-field'
import * as SearchHighlightModule from '@base-ui/react/search-highlight'
import { Select } from '@base-ui/react/select'
import { Separator } from '@base-ui/react/separator'
import { Slider } from '@base-ui/react/slider'
import * as SpotlightModule from '@base-ui/react/spotlight'
import { Switch } from '@base-ui/react/switch'
import { TextareaAutosize } from '@base-ui/react/textarea-autosize'
import { Sidebar } from '@base-ui/react/sidebar'
import { Lightbox } from '@base-ui/react/lightbox'
import { CalendarHeatmap } from '@base-ui/react/calendar-heatmap'
import { PromptInput } from '@base-ui/react/prompt-input'
import { ImageCompare } from '@base-ui/react/image-compare'
import { AvailabilityGrid } from '@base-ui/react/availability-grid'
import { BottomNavigation } from '@base-ui/react/bottom-navigation'
import { VoiceRecorder } from '@base-ui/react/voice-recorder'
import { InlineCompletion } from '@base-ui/react/inline-completion'
import { SwipeActions } from '@base-ui/react/swipe-actions'
import { SectionNav } from '@base-ui/react/section-nav'
import { LoadingOverlay } from '@base-ui/react/loading-overlay'
import { RollingNumber } from '@base-ui/react/rolling-number'
import { ZoomableView } from '@base-ui/react/zoomable-view'
import { Sticky } from '@base-ui/react/sticky'
import { SaveBar } from '@base-ui/react/save-bar'
import { TableOfContents } from '@base-ui/react/table-of-contents'
import { Header } from '@base-ui/react/header'
import { AnnouncementBanner } from '@base-ui/react/announcement-banner'
import { DrillDownMenu } from '@base-ui/react/drill-down-menu'
import { PhoneInput } from '@base-ui/react/phone-input'
import { Citation } from '@base-ui/react/citation'
import { CameraCapture } from '@base-ui/react/camera-capture'
import { ListDetail } from '@base-ui/react/list-detail'
import { Log } from '@base-ui/react/log'
import { MessageThread } from '@base-ui/react/message-thread'
import { LinkCard } from '@base-ui/react/link-card'
import { WheelPicker } from '@base-ui/react/wheel-picker'
import { ReasoningDisclosure } from '@base-ui/react/reasoning-disclosure'
import { AnimatedImage } from '@base-ui/react/animated-image'
import { TruncatedText } from '@base-ui/react/truncated-text'
import { Tabs } from '@base-ui/react/tabs'
import { TagGroup } from '@base-ui/react/tag-group'
import { TagsInput } from '@base-ui/react/tags-input'
import { TimeField } from '@base-ui/react/time-field'
import { TimePicker } from '@base-ui/react/time-picker'
import { TimeRangePicker } from '@base-ui/react/time-range-picker'
import { Timer } from '@base-ui/react/timer'
import { Toast } from '@base-ui/react/toast'
import { Tour } from '@base-ui/react/tour'
import { Toggle } from '@base-ui/react/toggle'
import { ToggleGroup } from '@base-ui/react/toggle-group'
import { Toolbar } from '@base-ui/react/toolbar'
import { YearField } from '@base-ui/react/year-field'
import { Listbox } from '@base-ui/react/listbox'
import { MediaPlayer } from '@base-ui/react/media-player'
import { LiveAnnouncer } from '@base-ui/react/live-announcer'
import { SkipNavLink } from '@base-ui/react/skip-nav-link'
import { VisuallyHidden } from '@base-ui/react/visually-hidden'
import { Tooltip } from '@base-ui/react/tooltip'
import { NumberField } from '@base-ui/react/number-field'
import { OverflowList } from '@base-ui/react/overflow-list'
import { Splitter } from '@base-ui/react/splitter'
import { Stepper } from '@base-ui/react/stepper'
import { Carousel } from '@base-ui/react/carousel'
import { Stories } from '@base-ui/react/stories'
import { Marquee } from '@base-ui/react/marquee'
import { AngleSlider } from '@base-ui/react/angle-slider'
import { ColorPicker } from '@base-ui/react/color-picker'
import { ColorSwatch } from '@base-ui/react/color-swatch'
import { ColorSwatchPicker } from '@base-ui/react/color-swatch-picker'
import { SignaturePad } from '@base-ui/react/signature-pad'
import { Virtualizer } from '@base-ui/react/virtualizer'
import { SortableList } from '@base-ui/react/sortable-list'
import { Repeater } from '@base-ui/react/repeater'
import { TransferList } from '@base-ui/react/transfer-list'
import { DataTable } from '@base-ui/react/data-table'
import { Treegrid } from '@base-ui/react/treegrid'
import { EmojiPicker } from '@base-ui/react/emoji-picker'
import { GridList } from '@base-ui/react/grid-list'
import { Tree } from '@base-ui/react/tree'
import { JsonTreeView } from '@base-ui/react/json-tree-view'
import { TreeSelect } from '@base-ui/react/tree-select'

import { Calendar } from '@base-ui/react/calendar'
import { RangeCalendar } from '@base-ui/react/range-calendar'
import { MonthCalendar } from '@base-ui/react/month-calendar'
import { MonthRangeCalendar } from '@base-ui/react/month-range-calendar'
import { YearCalendar } from '@base-ui/react/year-calendar'
import { YearRangeCalendar } from '@base-ui/react/year-range-calendar'
import { DatePicker } from '@base-ui/react/date-picker'
import { DateRangePicker } from '@base-ui/react/date-range-picker'
import { MonthPicker } from '@base-ui/react/month-picker'
import { MonthRangePicker } from '@base-ui/react/month-range-picker'
import { YearPicker } from '@base-ui/react/year-picker'
import { YearRangePicker } from '@base-ui/react/year-range-picker'
import { WeekCalendar } from '@base-ui/react/week-calendar'
import { WeekPicker } from '@base-ui/react/week-picker'
import * as React from 'react'
import { buildTree } from './tree'
import { trees } from './trees'

/**
 * Each component of `PRIMITIVE_COMPONENTS` as a tree of its parts, built from its props: the
 * server HTML parity (`SsrHtml.test.tsx`) renders each state with it, and the `data-slot` test
 * (`../primitive/DataSlot.test.tsx`) mounts it. The ids of `./trees` are built from their
 * primitive's `<camel id>Tree` (BN-626); the builders below are the trees that data cannot say
 * (`as-built/626.md` gives the reason of each).
 */
export const builders: Record<string, (props: Record<string, unknown>) => React.ReactElement> = {
  // A hook module with no part: nothing to render, and no state space to read a tree for.
  hotkeys: () => <React.Fragment />,
  // Its children are render functions that spread the props they are given into elements the tree has no part for.
  virtualizer: ({ grouped, trailing, ...props }) => {
    const items = Array.from({ length: 40 }, (_, index) => `Item ${index}`)
    const table = props.layout === 'table'
    const list = (
      <Virtualizer
        items={
          grouped
            ? [0, 1, 2, 3].map((group) => ({ items: items.slice(group * 10, group * 10 + 10) }))
            : items
        }
        columns={props.layout === 'grid' ? 3 : undefined}
        renderGroupHeader={
          grouped
            ? (_group: unknown, index: number, headerProps: object) => (
                <div {...headerProps}>Group {index}</div>
              )
            : undefined
        }
        trailing={
          trailing ? (
            table ? (
              <tr>
                <td>More</td>
              </tr>
            ) : (
              <div>More</div>
            )
          ) : undefined
        }
        {...props}
      >
        {(item: string, _index: number, itemProps: object) =>
          table ? (
            <tr {...itemProps}>
              <td>{item}</td>
            </tr>
          ) : (
            <div {...itemProps}>{item}</div>
          )
        }
      </Virtualizer>
    )
    return table ? <table>{list}</table> : list
  },
  // The grid is a computed model: events looked up by id, slices of a day's events, handles by segment kind, an indicator by row and column.
  scheduler: ({ selected, empty, labelled, ...props }) => {
    const events = empty ? [] : SCHEDULER_EVENTS
    const find = (entry: any) => events.find((event) => event.id === entry.id)
    return (
      <Scheduler.Root
        {...props}
        locale={(props.locale as string | undefined) ?? 'en-US'}
        today="2026-11-10"
        now="2026-11-10T09:10"
        defaultDate="2026-11-10"
        minTime="08:00"
        maxTime="11:00"
        events={events}
        value={selected ? { start: '2026-11-10T09:00', end: '2026-11-10T10:00' } : undefined}
        onViewChange={props.view === undefined ? undefined : NOOP}
      >
        <Scheduler.Heading />
        <Scheduler.PrevButton />
        <Scheduler.TodayButton>Today</Scheduler.TodayButton>
        <Scheduler.NextButton />
        {props.view === 'agenda' ? (
          <Scheduler.Agenda>
            {(agenda: any) => (
              <React.Fragment>
                {agenda.days.map((day: any) => (
                  <Scheduler.AgendaDay key={day.date} date={day.date}>
                    <Scheduler.AgendaHeading />
                    {day.events.map((entry: any) => schedulerSegment(find(entry), entry, false))}
                  </Scheduler.AgendaDay>
                ))}
                <Scheduler.Empty>No events</Scheduler.Empty>
              </React.Fragment>
            )}
          </Scheduler.Agenda>
        ) : (
          <Scheduler.Grid aria-label={labelled ? 'Calendar' : undefined}>
            {(grid: any) =>
              grid.view === 'month' ? (
                <React.Fragment>
                  <Scheduler.GridHeader>
                    <Scheduler.GridRow>
                      {grid.weekdays.map((weekday: any) => (
                        <Scheduler.HeaderCell key={weekday.index} weekday={weekday.index} />
                      ))}
                    </Scheduler.GridRow>
                  </Scheduler.GridHeader>
                  <Scheduler.GridBody>
                    {grid.weeks.map((week: any) => (
                      <Scheduler.GridRow key={week.days[0].date}>
                        {week.days.map((day: any) => (
                          <Scheduler.Slot key={day.date} date={day.date}>
                            {day.events
                              .slice(0, 1)
                              .map((entry: any) => schedulerSegment(find(entry), entry, false))}
                            {day.events.length > 1 ? (
                              <Scheduler.MoreButton date={day.date} count={day.events.length - 1} />
                            ) : null}
                          </Scheduler.Slot>
                        ))}
                      </Scheduler.GridRow>
                    ))}
                  </Scheduler.GridBody>
                </React.Fragment>
              ) : (
                <React.Fragment>
                  <Scheduler.GridHeader>
                    <Scheduler.GridRow>
                      <Scheduler.HeaderCell />
                      {grid.days.map((day: any) => (
                        <Scheduler.HeaderCell key={day.date} date={day.date} />
                      ))}
                    </Scheduler.GridRow>
                    <Scheduler.GridRow>
                      <Scheduler.RowHeader />
                      {grid.allDay.map((cell: any) => (
                        <Scheduler.Slot key={cell.date} date={cell.date}>
                          {cell.events.map((entry: any) =>
                            schedulerSegment(find(entry), entry, true),
                          )}
                        </Scheduler.Slot>
                      ))}
                    </Scheduler.GridRow>
                  </Scheduler.GridHeader>
                  <Scheduler.GridBody>
                    {grid.rows.map((row: any, rowIndex: number) => (
                      <Scheduler.GridRow key={row.time}>
                        <Scheduler.RowHeader time={row.hourStart ? row.time : undefined} />
                        {row.slots.map((slot: any, dayIndex: number) => (
                          <Scheduler.Slot key={slot.start} start={slot.start}>
                            {slot.events.map((entry: any) =>
                              schedulerSegment(find(entry), entry, true),
                            )}
                            {grid.placeholder?.slot === slot.start ? (
                              <Scheduler.Placeholder />
                            ) : null}
                            {rowIndex === 0 && grid.now?.date === grid.days[dayIndex].date ? (
                              <Scheduler.NowIndicator />
                            ) : null}
                          </Scheduler.Slot>
                        ))}
                      </Scheduler.GridRow>
                    ))}
                  </Scheduler.GridBody>
                </React.Fragment>
              )
            }
          </Scheduler.Grid>
        )}
      </Scheduler.Root>
    )
  },
}

const NOOP = () => {}
const schedulerSegment = (event: any, entry: any, handles: boolean) => (
  <React.Fragment key={`${entry.id}@${entry.date}`}>
    <Scheduler.Event event={event} segment={entry}>
      {event.title}
    </Scheduler.Event>
    {handles ? <Scheduler.MoveHandle event={event} segment={entry} /> : null}
    {handles && !entry.allDay ? (
      <Scheduler.ResizeHandle event={event} segment={entry} edge="end" />
    ) : null}
  </React.Fragment>
)
const SCHEDULER_EVENTS = [
  { id: 'standup', title: 'Standup', start: '2026-11-10T09:00', end: '2026-11-10T09:30' },
  { id: 'review', title: 'Review', start: '2026-11-10T09:00', end: '2026-11-10T10:30' },
  { id: 'trip', title: 'Trip', start: '2026-11-09', end: '2026-11-12', allDay: true },
  {
    id: 'fixed',
    title: 'Fixed',
    start: '2026-11-11T08:30',
    end: '2026-11-11T09:00',
    readOnly: true,
  },
]

function DirectionProbe() {
  return <span data-direction={useDirection()}>Text</span>
}

const components: Record<string, unknown> = {
  Accordion,
  AlertDialog,
  Autocomplete,
  Avatar,
  Breadcrumb,
  Button,
  Cascader,
  Checkbox,
  Clipboard,
  CheckboxGroup,
  Collapsible,
  CurrencyInput,
  DateField,
  DateTimeField,
  DurationField,
  Combobox,
  Composite,
  ContextMenu,
  CSPProvider,
  Dialog,
  DirectionProvider,
  Drawer,
  Editable,
  Field,
  FileUpload,
  ImageCropper,
  InfiniteScroll,
  FloatingPanel,
  FocusTrap,
  Fieldset,
  Form,
  Input,
  Menu,
  MonthField,
  Menubar,
  MentionInput,
  TokenField,
  NavigationMenu,
  Meter,
  MeterGroup,
  OTPField,
  MaskedInput,
  PaymentCard,
  Pagination,
  PasswordInput,
  Popconfirm,
  Popover,
  Presence,
  PreviewCard,
  Progress,
  QrCode,
  AgentAvatar,
  ProgressGroup,
  Radio,
  RadioGroup,
  Rating,
  RatingDisplay,
  Scheduler,
  ScrollArea,
  SegmentGroup,
  SearchField,
  SearchHighlight: (SearchHighlightModule as Record<string, any>).SearchHighlight,
  Select,
  Separator,
  DirectionProbe,
  Spotlight: (SpotlightModule as Record<string, any>).Spotlight,
  Slider,
  Switch,
  TextareaAutosize,
  Tabs,
  TagGroup,
  TagsInput,
  TimeField,
  Timer,
  Toast,
  Tour,
  Toggle,
  ToggleGroup,
  Toolbar,
  YearField,
  Listbox,
  MediaPlayer,
  LiveAnnouncer,
  SkipNavLink,
  VisuallyHidden,
  Tooltip,
  NumberField,
  OverflowList,
  Splitter,
  Stepper,
  Carousel,
  Stories,
  Marquee,
  AngleSlider,
  ColorPicker,
  ColorSwatch,
  ColorSwatchPicker,
  SignaturePad,
  Virtualizer,
  SortableList,
  Repeater,
  TransferList,
  DataTable,
  Treegrid,
  EmojiPicker,
  GridList,
  Tree,
  JsonTreeView,
  TreeSelect,
  Calendar,
  RangeCalendar,
  MonthCalendar,
  MonthRangeCalendar,
  YearCalendar,
  YearRangeCalendar,
  DatePicker,
  DateRangePicker,
  MonthPicker,
  MonthRangePicker,
  YearPicker,
  YearRangePicker,
  WeekCalendar,
  WeekPicker,
  TimePicker,
  TimeRangePicker,
  Sidebar,
  Lightbox,
  CalendarHeatmap,
  PromptInput,
  ImageCompare,
  PhoneInput,
  AvailabilityGrid,
  TruncatedText,
  BottomNavigation,
  Citation,
  VoiceRecorder,
  ListDetail,
  Sticky,
  SaveBar,
  TableOfContents,
  Header,
  AnnouncementBanner,
  DrillDownMenu,
  SectionNav,
  Log,
  MessageThread,
  LinkCard,
  WheelPicker,
  AnimatedImage,
  LoadingOverlay,
  AlphabetIndex,
  InlineCompletion,
  ReasoningDisclosure,
  RollingNumber,
  CameraCapture,
  SwipeActions,
  ZoomableView,
}

for (const [id, tree] of Object.entries(trees)) {
  builders[id] = (props) => buildTree(tree, components, props)
}
