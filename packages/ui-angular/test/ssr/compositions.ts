/**
 * The basic composition of every ported component, rendered on the server and hydrated by
 * `test/ssr.test.ts` (and server-rendered without a DOM by `test/ssr.server.test.ts`). Each is a
 * root component (`app-root`). Popups appear closed and open (`defaultOpen`): upstream renders a
 * portal's content only after it mounts, so the server HTML of an open popup has no popup either.
 */
import { Component } from '@angular/core'
import type { Type } from '@angular/core'
import { Accordion } from '../../src/accordion'
import { AngleSlider } from '../../src/angle-slider'
import { AlertDialog } from '../../src/alert-dialog'
import { AvatarFallback, AvatarImage, AvatarRoot } from '../../src/avatar'
import { Button } from '../../src/button'
import { Carousel } from '../../src/carousel'
import { Checkbox } from '../../src/checkbox'
import { Clipboard } from '../../src/clipboard'
import { CheckboxGroup } from '../../src/checkbox-group'
import { ColorPicker } from '../../src/color-picker'
import { ColorSwatch } from '../../src/color-swatch'
import { ColorSwatchPicker } from '../../src/color-swatch-picker'
import { CollapsiblePanel, CollapsibleRoot, CollapsibleTrigger } from '../../src/collapsible'
import { Autocomplete } from '../../src/autocomplete'
import { Combobox } from '../../src/combobox'
import { Composite } from '../../src/composite'
import { ContextMenu } from '../../src/context-menu'
import { CSPProvider } from '../../src/csp-provider'
import { createColorMode, useColorMode } from '../../src/color-mode'
import { Dialog, createDialogHandle } from '../../src/dialog'
import { DirectionProvider } from '../../src/direction-provider'
import { Drawer } from '../../src/drawer'
import { Field } from '../../src/field'
import { Fieldset } from '../../src/fieldset'
import { Form } from '../../src/form'
import { Input } from '../../src/input'
import { Menu } from '../../src/menu'
import { Menubar } from '../../src/menubar'
import { MeterIndicator, MeterLabel, MeterRoot, MeterTrack, MeterValue } from '../../src/meter'
import { MeterGroup } from '../../src/meter-group'
import { ProgressGroup } from '../../src/progress-group'
import { QrCode } from '../../src/qr-code'
import { AgentAvatar } from '../../src/agent-avatar'
import { EmojiPicker, EmojiPickerListContent } from '../../src/emoji-picker'
import { emojiFixture } from '../../../ui-core/test/emoji-picker-fixture'
import { NavigationMenu } from '../../src/navigation-menu'
import { NumberField } from '../../src/number-field'
import { OTPField } from '../../src/otp-field'
import { Popover } from '../../src/popover'
import { Presence } from '../../src/presence'
import { PreviewCard } from '../../src/preview-card'
import {
  ProgressIndicator,
  ProgressLabel,
  ProgressRoot,
  ProgressTrack,
  ProgressValue,
} from '../../src/progress'
import { Listbox } from '../../src/listbox'
import { Pagination } from '../../src/pagination'
import { Rating } from '../../src/rating'
import { RatingDisplay } from '../../src/rating-display'
import { FileUpload } from '../../src/file-upload'
import { Tree } from '../../src/tree'
import { TreeSelect } from '../../src/tree-select'
import { GridList } from '../../src/grid-list'
import { DataTable } from '../../src/data-table'
import { Treegrid } from '../../src/treegrid'
import { Stepper } from '../../src/stepper'
import { TagGroup } from '../../src/tag-group'
import { TagsInput } from '../../src/tags-input'
import { Editable } from '../../src/editable'
import { Calendar } from '../../src/calendar'
import { Cascader } from '../../src/cascader'
import { RangeCalendar } from '../../src/range-calendar'
import { DateField } from '../../src/date-field'
import { DateTimeField } from '../../src/date-time-field'
import { TimeField } from '../../src/time-field'
import { DurationField } from '../../src/duration-field'
import { Timer } from '../../src/timer'
import { Marquee } from '../../src/marquee'
import { Scheduler } from '../../src/scheduler'
import { SegmentGroup } from '../../src/segment-group'
import { MediaPlayer } from '../../src/media-player'
import { MentionInput } from '../../src/mention-input'
import { TokenField } from '../../src/token-field'
import { TransferList } from '../../src/transfer-list'
import { SortableList } from '../../src/sortable-list'
import { InfiniteScroll } from '../../src/infinite-scroll'
import { JsonTreeView } from '../../src/json-tree-view'
import { MaskedInput } from '../../src/masked-input'
import { TextareaAutosize } from '../../src/textarea-autosize'
import { PromptInput } from '../../src/prompt-input'
import { InlineCompletion } from '../../src/inline-completion'
import { MessageThread } from '../../src/message-thread'
import { ImageCompare } from '../../src/image-compare'
import { BottomNavigation } from '../../src/bottom-navigation'
import { AlphabetIndex } from '../../src/alphabet-index'
import { Citation } from '../../src/citation'
import { SaveBar } from '../../src/save-bar'
import { VoiceRecorder } from '../../src/voice-recorder'
import { SearchHighlight } from '../../src/search-highlight'
import { PaymentCard } from '../../src/payment-card'
import { CameraCapture } from '../../src/camera-capture'
import { AnnouncementBanner } from '../../src/announcement-banner'
import { DrillDownMenu } from '../../src/drill-down-menu'
import { SectionNav } from '../../src/section-nav'
import { LoadingOverlay } from '../../src/loading-overlay'
import { Repeater } from '../../src/repeater'
import { RollingNumber } from '../../src/rolling-number'
import { Stories } from '../../src/stories'
import { ZoomableView } from '../../src/zoomable-view'
import { Sticky } from '../../src/sticky'
import { Header } from '../../src/header'
import { Log } from '../../src/log'
import { ReasoningDisclosure } from '../../src/reasoning-disclosure'
import { SwipeActions } from '../../src/swipe-actions'
import { LinkCardLink, LinkCardRoot } from '../../src/link-card'
import { WheelPicker } from '../../src/wheel-picker'
import { ListDetail } from '../../src/list-detail'
import { TableOfContents } from '../../src/table-of-contents'
import { PhoneInput } from '../../src/phone-input'
import { AnimatedImage } from '../../src/animated-image'
import { metadata as phoneMetadata } from '../../../ui-core/test/phone-input-fixture'
import { WeekCalendar } from '../../src/week-calendar'
import { WeekPicker } from '../../src/week-picker'
import { CurrencyInput } from '../../src/currency-input'
import { DatePicker } from '../../src/date-picker'
import { DateRangePicker } from '../../src/date-range-picker'
import { MonthCalendar } from '../../src/month-calendar'
import { MonthRangeCalendar } from '../../src/month-range-calendar'
import { YearCalendar } from '../../src/year-calendar'
import { YearRangeCalendar } from '../../src/year-range-calendar'
import { MonthField } from '../../src/month-field'
import { YearField } from '../../src/year-field'
import { MonthPicker } from '../../src/month-picker'
import { Sidebar } from '../../src/sidebar'
import { Lightbox } from '../../src/lightbox'
import { CalendarHeatmap } from '../../src/calendar-heatmap'
import { AvailabilityGrid } from '../../src/availability-grid'
import { TimePicker } from '../../src/time-picker'
import { TimeRangePicker } from '../../src/time-range-picker'
import { MonthRangePicker } from '../../src/month-range-picker'
import { YearPicker } from '../../src/year-picker'
import { YearRangePicker } from '../../src/year-range-picker'
import { Radio } from '../../src/radio'
import { RadioGroup } from '../../src/radio-group'
import { ScrollArea } from '../../src/scroll-area'
import { Select } from '../../src/select'
import { Separator } from '../../src/separator'
import { Slider } from '../../src/slider'
import { Splitter } from '../../src/splitter'
import { Breadcrumb } from '../../src/breadcrumb'
import { PasswordInput } from '../../src/password-input'
import { SearchField } from '../../src/search-field'
import { ImageCropper } from '../../src/image-cropper'
import { SignaturePad } from '../../src/signature-pad'
import { FocusTrap } from '../../src/focus-trap'
import { Virtualizer, VirtualizerItem } from '../../src/virtualizer'
import { Tour } from '../../src/tour'
import { Switch } from '../../src/switch'
import { Tabs } from '../../src/tabs'
import { Toast } from '../../src/toast'
import { Toggle } from '../../src/toggle'
import { ToggleGroup } from '../../src/toggle-group'
import { Toolbar } from '../../src/toolbar'
import { Tooltip, createTooltipHandle } from '../../src/tooltip'
import { TruncatedText } from '../../src/truncated-text'

const TRUNCATED_TEXT = `
  <ng-container hamurTruncatedTextRoot truncate="middle">
    <span hamurTruncatedTextText text="packages/app/src/components/Navigation.tsx"></span>
    <ng-template hamurTruncatedTextPortal>
      <div hamurTruncatedTextPositioner [sideOffset]="8">
        <div hamurTruncatedTextPopup><div hamurTruncatedTextArrow></div></div>
      </div>
    </ng-template>
  </ng-container>`

function root(imports: readonly unknown[], template: string, members: object = {}): Type<unknown> {
  class Root {
    constructor() {
      Object.assign(this, members)
    }
  }
  Component({ selector: 'app-root', imports: imports as any[], template })(Root)
  return Root
}

/**
 * A root open by default and a detached trigger (upstream's `handle-backed root ownership`
 * server test): the server and the render that hydrates show the trigger closed, from the
 * handle's fallback store, and it shows the root open once mounted. Each instance has its own
 * handle, as each request would.
 */
function detached(imports: readonly unknown[], prefix: string, createHandle: () => unknown) {
  class Root {
    readonly handle = createHandle()
  }
  Component({
    selector: 'app-root',
    imports: imports as any[],
    template: `
      <ng-container
        ${prefix}Root
        [handle]="handle"
        [defaultOpen]="true"
        defaultTriggerId="trigger"
      ></ng-container>
      <button ${prefix}Trigger [handle]="handle" id="trigger">Trigger</button>
      <p>after</p>
    `,
  })(Root)
  return Root
}

const open = (template: string) =>
  template.replace(/(hamurDrawerRoot|Root)( |>)/, '$1 [defaultOpen]="true"$2')

const DIALOG = `
  <ng-container hamurDialogRoot>
    <button hamurDialogTrigger>Open dialog</button>
    <ng-template hamurDialogPortal>
      <div hamurDialogBackdrop></div>
      <div hamurDialogViewport>
        <div hamurDialogPopup>
          <h2 hamurDialogTitle>Title</h2>
          <p hamurDialogDescription>Description</p>
          <button hamurDialogClose>Close</button>
        </div>
      </div>
    </ng-template>
  </ng-container>
  <p>after</p>
`

const LIGHTBOX = `
  <ng-container hamurLightboxRoot [items]="items" [defaultValue]="1">
    <button hamurLightboxTrigger [index]="0">A lake</button>
    <button hamurLightboxTrigger [index]="1">A hill</button>
    <ng-template hamurLightboxPortal>
      <div hamurLightboxBackdrop></div>
      <div hamurLightboxPopup>
        <span hamurLightboxValue></span>
        <button hamurLightboxZoomOut></button>
        <button hamurLightboxZoomIn></button>
        <button hamurLightboxClose></button>
        <div hamurLightboxViewport #viewport="hamurLightboxViewport">
          @for (index of viewport.window(); track index) {
            <div hamurLightboxSlide [index]="index">
              <img hamurLightboxImage [index]="index" />
              <div hamurLightboxCaption [index]="index">{{ items[index].caption }}</div>
            </div>
          }
        </div>
        <button hamurLightboxPrevious></button>
        <button hamurLightboxNext></button>
        <div hamurLightboxThumbnails>
          @for (index of [0, 1, 2]; track index) {
            <button hamurLightboxThumbnail [index]="index"></button>
          }
        </div>
      </div>
    </ng-template>
  </ng-container>
  <p>after</p>
`
const LIGHTBOX_ITEMS = {
  items: [
    { src: '/a.jpg', alt: 'A lake', width: 800, height: 600, caption: 'Lake' },
    { src: '/b.jpg', alt: 'A hill', width: 600, height: 800, caption: 'Hill' },
    { src: '/c.jpg', alt: 'A field', width: 800, height: 800, caption: 'Field' },
  ],
}

const ALERT_DIALOG = DIALOG.replaceAll('hamurDialog', 'hamurAlertDialog')

const DRAWER = `
  <ng-container hamurDrawerProvider>
    <div hamurDrawerIndentBackground></div>
    <div hamurDrawerIndent>Page</div>
    <ng-container hamurDrawerRoot>
      <button hamurDrawerTrigger>Open</button>
      <div hamurDrawerSwipeArea></div>
      <ng-template hamurDrawerPortal>
        <div hamurDrawerBackdrop></div>
        <div hamurDrawerViewport>
          <div hamurDrawerPopup>
            <h2 hamurDrawerTitle>Title</h2>
            <p hamurDrawerDescription>Description</p>
            <div hamurDrawerContent>Content</div>
            <button hamurDrawerClose>Close</button>
          </div>
        </div>
      </ng-template>
    </ng-container>
  </ng-container>
`

const POPOVER = `
  <ng-container hamurPopoverRoot>
    <button hamurPopoverTrigger>Notifications</button>
    <ng-template hamurPopoverPortal>
      <div hamurPopoverBackdrop></div>
      <div hamurPopoverPositioner [sideOffset]="8">
        <div hamurPopoverPopup>
          <div hamurPopoverArrow></div>
          <h2 hamurPopoverTitle>Notifications</h2>
          <p hamurPopoverDescription>You are all caught up.</p>
          <button hamurPopoverClose>Close</button>
        </div>
      </div>
    </ng-template>
  </ng-container>
  <p>after</p>
`

const TOOLTIP = `
  <div hamurTooltipProvider>
    <ng-container hamurTooltipRoot>
      <button hamurTooltipTrigger>B</button>
      <ng-template hamurTooltipPortal>
        <div hamurTooltipPositioner [sideOffset]="8">
          <div hamurTooltipPopup><div hamurTooltipArrow></div>Bold</div>
        </div>
      </ng-template>
    </ng-container>
  </div>
`

const PREVIEW_CARD = `
  <ng-container hamurPreviewCardRoot>
    <a hamurPreviewCardTrigger href="#card">Card</a>
    <ng-template hamurPreviewCardPortal>
      <div hamurPreviewCardBackdrop></div>
      <div hamurPreviewCardPositioner>
        <div hamurPreviewCardPopup><div hamurPreviewCardArrow></div>Preview</div>
      </div>
    </ng-template>
  </ng-container>
`

const MENU = `
  <ng-container hamurMenuRoot>
    <button hamurMenuTrigger>Open menu</button>
    <ng-template hamurMenuPortal>
      <div hamurMenuPositioner [sideOffset]="6">
        <div hamurMenuPopup>
          <div hamurMenuArrow></div>
          <div hamurMenuGroup>
            <div hamurMenuGroupLabel>Edit</div>
            <div hamurMenuItem>Rename</div>
          </div>
          <div hamurMenuSeparator></div>
          <div hamurMenuCheckboxItem [defaultChecked]="true">
            <span hamurMenuCheckboxItemIndicator></span>Show grid
          </div>
          <div hamurMenuRadioGroup defaultValue="a">
            <div hamurMenuRadioItem value="a"><span hamurMenuRadioItemIndicator></span>A</div>
          </div>
          <ng-container hamurMenuSubmenuRoot>
            <div hamurMenuSubmenuTrigger>Share</div>
            <ng-template hamurMenuPortal>
              <div hamurMenuPositioner>
                <div hamurMenuPopup><div hamurMenuItem>Copy link</div></div>
              </div>
            </ng-template>
          </ng-container>
        </div>
      </div>
    </ng-template>
  </ng-container>
`

const CONTEXT_MENU = `
  <ng-container hamurContextMenuRoot>
    <div hamurContextMenuTrigger>Right click here</div>
    <ng-template hamurMenuPortal>
      <div hamurMenuPositioner>
        <div hamurMenuPopup><div hamurMenuItem>Back</div></div>
      </div>
    </ng-template>
  </ng-container>
`

const MENUBAR = `
  <div hamurMenubar>
    <ng-container hamurMenuRoot>
      <button hamurMenuTrigger>File</button>
      <ng-template hamurMenuPortal>
        <div hamurMenuPositioner><div hamurMenuPopup><div hamurMenuItem>Open</div></div></div>
      </ng-template>
    </ng-container>
    <ng-container hamurMenuRoot>
      <button hamurMenuTrigger>Edit</button>
      <ng-template hamurMenuPortal>
        <div hamurMenuPositioner><div hamurMenuPopup><div hamurMenuItem>Copy</div></div></div>
      </ng-template>
    </ng-container>
  </div>
`

const SELECT = `
  <ng-container hamurSelectRoot name="fruit" [items]="items">
    <div hamurSelectLabel>Fruit</div>
    <button hamurSelectTrigger>
      <span hamurSelectValue placeholder="Pick a fruit"></span>
      <span hamurSelectIcon></span>
    </button>
    <ng-template hamurSelectPortal>
      <div hamurSelectBackdrop></div>
      <div hamurSelectPositioner [alignItemWithTrigger]="false">
        <div hamurSelectPopup>
          <div hamurSelectArrow></div>
          <div hamurSelectScrollUpArrow></div>
          <div hamurSelectList>
            <div hamurSelectGroup>
              <div hamurSelectGroupLabel>Fruits</div>
              <div hamurSelectItem value="apple">
                <span hamurSelectItemIndicator></span><span hamurSelectItemText>Apple</span>
              </div>
            </div>
            <div hamurSelectSeparator></div>
            <div hamurSelectItem value="banana"><span hamurSelectItemText>Banana</span></div>
          </div>
          <div hamurSelectScrollDownArrow></div>
        </div>
      </div>
    </ng-template>
  </ng-container>
  <p>after</p>
`
const FRUITS = { items: { apple: 'Apple', banana: 'Banana' } }

const COMBOBOX = `
  <ng-container hamurComboboxRoot name="fruit" [items]="items">
    <div hamurComboboxInputGroup>
      <input hamurComboboxInput />
      <button hamurComboboxClear>x</button>
      <button hamurComboboxTrigger><span hamurComboboxIcon></span></button>
    </div>
    <ng-template hamurComboboxPortal>
      <div hamurComboboxPositioner>
        <div hamurComboboxPopup>
          <div hamurComboboxEmpty>No results</div>
          <div hamurComboboxList>
            <ng-template hamurComboboxCollection let-item>
              <div hamurComboboxItem [value]="item"><span hamurComboboxItemIndicator></span>{{ item }}</div>
            </ng-template>
          </div>
        </div>
      </div>
    </ng-template>
  </ng-container>
  <p>after</p>
`
const AUTOCOMPLETE = `
  <ng-container hamurAutocompleteRoot [items]="items">
    <input hamurAutocompleteInput />
    <ng-template hamurAutocompletePortal>
      <div hamurAutocompletePositioner>
        <div hamurAutocompletePopup>
          <div hamurAutocompleteList>
            <ng-template hamurAutocompleteCollection let-item>
              <div hamurAutocompleteItem [value]="item">{{ item }}</div>
            </ng-template>
          </div>
        </div>
      </div>
    </ng-template>
  </ng-container>
  <p>after</p>
`
const LIST = { items: ['apple', 'banana', 'cherry'] }

const NAVIGATION_MENU = `
  <nav hamurNavigationMenuRoot>
    <ul hamurNavigationMenuList>
      <li hamurNavigationMenuItem value="one">
        <button hamurNavigationMenuTrigger>One <span hamurNavigationMenuIcon></span></button>
        <div hamurNavigationMenuContent><a hamurNavigationMenuLink href="#a">Link A</a></div>
      </li>
      <li hamurNavigationMenuItem><a hamurNavigationMenuLink href="#top">Top</a></li>
    </ul>
    <ng-template hamurNavigationMenuPortal>
      <div hamurNavigationMenuBackdrop></div>
      <div hamurNavigationMenuPositioner>
        <nav hamurNavigationMenuPopup>
          <div hamurNavigationMenuArrow></div>
          <div hamurNavigationMenuViewport></div>
        </nav>
      </div>
    </ng-template>
  </nav>
  <p>after</p>
`

// Upstream's nested demo: a root in the content of another root's item, with its own popup.
const NAVIGATION_MENU_NESTED = `
  <nav hamurNavigationMenuRoot>
    <ul hamurNavigationMenuList>
      <li hamurNavigationMenuItem value="overview">
        <button hamurNavigationMenuTrigger>Overview</button>
        <div hamurNavigationMenuContent>
          <a hamurNavigationMenuLink href="#a">Link A</a>
          <div hamurNavigationMenuRoot orientation="vertical">
            <ul hamurNavigationMenuList>
              <li hamurNavigationMenuItem value="handbook">
                <button hamurNavigationMenuTrigger>Handbook</button>
                <div hamurNavigationMenuContent><a hamurNavigationMenuLink href="#b">Link B</a></div>
              </li>
            </ul>
            <ng-template hamurNavigationMenuPortal>
              <div hamurNavigationMenuPositioner>
                <nav hamurNavigationMenuPopup><div hamurNavigationMenuViewport></div></nav>
              </div>
            </ng-template>
          </div>
        </div>
      </li>
    </ul>
    <ng-template hamurNavigationMenuPortal>
      <div hamurNavigationMenuPositioner>
        <nav hamurNavigationMenuPopup><div hamurNavigationMenuViewport></div></nav>
      </div>
    </ng-template>
  </nav>
  <p>after</p>
`

// Upstream's nested inline demo, its inner root: the content shows in a viewport without a
// positioner, open from the start.
const NAVIGATION_MENU_INLINE = `
  <nav hamurNavigationMenuRoot orientation="vertical" defaultValue="one">
    <ul hamurNavigationMenuList>
      <li hamurNavigationMenuItem value="one">
        <button hamurNavigationMenuTrigger>One</button>
        <div hamurNavigationMenuContent><a hamurNavigationMenuLink href="#a">Link A</a></div>
      </li>
      <li hamurNavigationMenuItem value="two">
        <button hamurNavigationMenuTrigger>Two</button>
        <div hamurNavigationMenuContent><a hamurNavigationMenuLink href="#b">Link B</a></div>
      </li>
    </ul>
    <div hamurNavigationMenuViewport></div>
  </nav>
  <p>after</p>
`

const TOAST = `
  <ng-container hamurToastProvider>
    <div hamurToastViewport></div>
  </ng-container>
  <p>after</p>
`

/** The first part of the template takes out its own host (no root comes before it). */
export const PRESENCE = `
    <div hamurPresence [present]="false">Hidden</div>
    <p>after</p>`

const colorMode = createColorMode({ storageKey: null, darkClass: null })

class ColorModeText {
  readonly state = useColorMode(colorMode, { serverPreference: 'dark' })
}
Component({
  selector: 'app-root',
  template: '<span>{{ state.preference() }} {{ state.mode() }}</span>',
})(ColorModeText)

export const compositions: Record<string, Type<unknown>> = {
  'color-mode': ColorModeText,
  accordion: root(
    [Accordion],
    `
    <div hamurAccordionRoot [defaultValue]="['a']">
      @for (item of ['a', 'b']; track item) {
        <div hamurAccordionItem [value]="item">
          <h3 hamurAccordionHeader><button hamurAccordionTrigger>Trigger {{ item }}</button></h3>
          <div hamurAccordionPanel>Panel {{ item }}</div>
        </div>
      }
    </div>
    <p>after</p>`,
  ),
  'alert-dialog': root([AlertDialog], ALERT_DIALOG),
  'alert-dialog (open)': root([AlertDialog], open(ALERT_DIALOG)),
  autocomplete: root([Autocomplete], AUTOCOMPLETE, LIST),
  avatar: root(
    [AvatarRoot, AvatarImage, AvatarFallback],
    `
    <span hamurAvatarRoot>
      <img hamurAvatarImage src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" alt="Ada" />
      <span hamurAvatarFallback>AL</span>
    </span>
    <span hamurAvatarRoot><span hamurAvatarFallback>KJ</span></span>
    <p>after</p>`,
  ),
  button: root(
    [Button],
    `<button hamurButton>Press</button><span hamurButton [nativeButton]="false">Span</span>`,
  ),
  cascader: root(
    [Cascader, Field],
    `
    <div hamurFieldRoot name="city">
      <label hamurFieldLabel>City</label>
      <ng-container hamurCascaderRoot defaultValue="tokyo" [items]="items" [getItemChildren]="getItemChildren">
        <button hamurCascaderTrigger>
          <span hamurCascaderValue placeholder="Choose a city"></span>
          <span hamurCascaderIcon></span>
        </button>
      </ng-container>
    </div>
    <ng-container hamurCascaderRoot defaultValue="tokyo" [items]="items" [getItemChildren]="getItemChildren">
      <div hamurCascaderLabel>Location</div>
      <div hamurCascaderColumns #columns="hamurCascaderColumns">
        @for (column of columns.columns(); track column.level) {
          <div hamurCascaderColumn [column]="column">
            @for (item of column.items; track item) {
              <div hamurCascaderItem [value]="item">
                <span hamurCascaderItemIndicator></span>
                <span hamurCascaderItemText></span>
                <span hamurCascaderItemIcon></span>
              </div>
            }
          </div>
        }
      </div>
    </ng-container>
    <p>after</p>`,
    {
      items: ['asia', 'europe'],
      getItemChildren: (value: string) =>
        ({ asia: ['japan'], japan: ['tokyo', 'osaka'], europe: ['paris'] })[value],
    },
  ),
  checkbox: root(
    [Checkbox],
    `
    <label>
      <span hamurCheckboxRoot name="a"><span hamurCheckboxIndicator></span></span>
      Unchecked
    </label>
    <label>
      <span hamurCheckboxRoot name="b" [defaultChecked]="true" uncheckedValue="off"><span hamurCheckboxIndicator></span></span>
      Checked
    </label>
    <p>after</p>`,
  ),
  'checkbox-group': root(
    [CheckboxGroup, Checkbox],
    `
    <div hamurCheckboxGroup [defaultValue]="['a']">
      <label><span hamurCheckboxRoot value="a"><span hamurCheckboxIndicator></span></span> A</label>
      <label><span hamurCheckboxRoot value="b"><span hamurCheckboxIndicator></span></span> B</label>
    </div>
    <p>after</p>`,
  ),
  presence: root([Presence], PRESENCE),
  'presence-keep-mounted': root(
    [Presence],
    `
    <div hamurPresence [present]="false" [keepMounted]="true">Kept</div>
    <p>after</p>`,
  ),
  collapsible: root(
    [CollapsibleRoot, CollapsibleTrigger, CollapsiblePanel],
    `
    <div hamurCollapsibleRoot>
      <button hamurCollapsibleTrigger>Toggle</button>
      <div hamurCollapsiblePanel>Panel</div>
    </div>
    <div hamurCollapsibleRoot [defaultOpen]="true">
      <button hamurCollapsibleTrigger>Toggle</button>
      <div hamurCollapsiblePanel>Panel</div>
    </div>
    <p>after</p>`,
  ),
  combobox: root([Combobox], COMBOBOX, LIST),
  composite: root(
    [Composite],
    `
    <div hamurCompositeRoot role="toolbar" aria-label="Formatting" [defaultHighlightedIndex]="1">
      <button hamurCompositeItem type="button">Bold</button>
      <button hamurCompositeItem type="button">Italic</button>
      <button hamurCompositeItem type="button" disabled [focusableWhenDisabled]="false">
        Underline
      </button>
    </div>
    <p>after</p>`,
  ),
  'context-menu': root([ContextMenu, Menu], CONTEXT_MENU),
  'csp-provider': root(
    [CSPProvider, ScrollArea],
    `
    <div hamurCSPProvider nonce="abc">
      <div hamurScrollAreaRoot><div hamurScrollAreaViewport><div hamurScrollAreaContent>Text</div></div></div>
    </div>`,
  ),
  dialog: root([Dialog], DIALOG),
  'dialog (open)': root([Dialog], open(DIALOG)),
  'dialog (detached trigger, open)': detached([Dialog], 'hamurDialog', createDialogHandle),
  'direction-provider': root(
    [DirectionProvider, Slider],
    `
    <div hamurDirectionProvider direction="rtl">
      <div hamurSliderRoot [defaultValue]="30">
        <div hamurSliderControl><div hamurSliderTrack><div hamurSliderThumb></div></div></div>
      </div>
    </div>`,
  ),
  drawer: root([Drawer], DRAWER),
  'drawer (open)': root([Drawer], open(DRAWER)),
  field: root(
    [Field],
    `
    <div hamurFieldRoot>
      <label hamurFieldLabel>Name</label>
      <input hamurFieldControl required />
      <p hamurFieldDescription>Your name</p>
      <p hamurFieldError>Required</p>
    </div>
    <div hamurFieldRoot [invalid]="true">
      <label hamurFieldLabel>Email</label>
      <input hamurFieldControl />
      <p hamurFieldError [match]="true">Invalid</p>
    </div>
    <p>after</p>`,
  ),
  fieldset: root(
    [Fieldset, Field],
    `
    <fieldset hamurFieldsetRoot>
      <div hamurFieldsetLegend>Billing</div>
      <div hamurFieldRoot><label hamurFieldLabel>Street</label><input hamurFieldControl /></div>
    </fieldset>
    <p>after</p>`,
  ),
  form: root(
    [Form, Field],
    `
    <form hamurForm>
      <div hamurFieldRoot name="email">
        <label hamurFieldLabel>Email</label>
        <input hamurFieldControl type="email" />
        <p hamurFieldError></p>
      </div>
      <button type="submit">Submit</button>
    </form>
    <p>after</p>`,
  ),
  input: root([Input], `<input hamurInput placeholder="Name" /><p>after</p>`),
  menu: root([Menu], MENU),
  'menu (open)': root([Menu], open(MENU)),
  menubar: root([Menubar, Menu], MENUBAR),
  meter: root(
    [MeterRoot, MeterLabel, MeterValue, MeterTrack, MeterIndicator],
    `
    <div hamurMeterRoot [value]="24">
      <span hamurMeterLabel>Storage</span>
      <span hamurMeterValue></span>
      <div hamurMeterTrack><div hamurMeterIndicator></div></div>
    </div>
    <p>after</p>`,
  ),
  'angle-slider': root(
    [AngleSlider],
    `
    <div hamurAngleSliderRoot [defaultValue]="90">
      <div hamurAngleSliderLabel>Rotation</div>
      <div hamurAngleSliderControl style="width: 200px; height: 200px">
        <div hamurAngleSliderIndicator></div>
        <div hamurAngleSliderMarker [value]="0"></div>
        <div hamurAngleSliderMarker [value]="90"></div>
        <div hamurAngleSliderMarker [value]="180"></div>
        <div hamurAngleSliderThumb></div>
      </div>
      <output hamurAngleSliderValue></output>
    </div>
    <p>after</p>`,
  ),
  clipboard: root(
    [Clipboard],
    `
    <div hamurClipboardRoot value="https://example.com/r/42">
      <label hamurClipboardLabel>Share link</label>
      <input hamurClipboardInput />
      <span hamurClipboardValue></span>
      <button hamurClipboardTrigger>
        <span hamurClipboardIndicator>Copy</span>
      </button>
    </div>
    <p>after</p>`,
  ),
  'qr-code': root(
    [QrCode],
    `
    <div hamurQrCodeRoot value="https://example.com/r/42" errorCorrection="Q">
      <svg hamurQrCodeFrame><path hamurQrCodePattern /></svg>
      <div hamurQrCodeOverlay><img alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" /></div>
      <button hamurQrCodeDownloadTrigger><span aria-hidden="true">↓</span></button>
    </div>
    <p>after</p>`,
  ),
  'agent-avatar': root(
    [AgentAvatar],
    `
    <div hamurAgentAvatarRoot state="thinking" name="Researcher">
      <canvas hamurAgentAvatarFace></canvas>
    </div>
    <p>after</p>`,
  ),
  'emoji-picker': root(
    [EmojiPicker, EmojiPickerListContent],
    `
    <div hamurEmojiPickerRoot [data]="data" [emojiVersion]="15" [columns]="5" [virtualized]="false">
      <input hamurEmojiPickerSearch />
      <div hamurEmojiPickerViewport>
        <div hamurEmojiPickerEmpty>No results</div>
        <div hamurEmojiPickerList>
          <ng-template hamurEmojiPickerListContent let-list>
            @for (group of list.groups; track group.id) {
              <div hamurEmojiPickerGroup [group]="group">
                <div hamurEmojiPickerGroupLabel [group]="group">{{ group.label }}</div>
                @for (row of group.rows; track row.index) {
                  <div hamurEmojiPickerRow [row]="row">
                    @for (cell of row.cells; track cell.key) {
                      <div hamurEmojiPickerItem [cell]="cell">{{ cell.emoji }}</div>
                    }
                  </div>
                }
              </div>
            }
          </ng-template>
        </div>
      </div>
      <button hamurEmojiPickerSkinToneItem value="dark"></button>
    </div>
    <p>after</p>`,
    { data: emojiFixture },
  ),
  timer: root(
    [Timer],
    `
    <div hamurTimerRoot [duration]="300000">
      <span hamurTimerLabel>Time left to answer</span>
      <time hamurTimerValue></time>
      <button hamurTimerTrigger action="toggle"><svg viewBox="0 0 10 10"></svg></button>
    </div>
    <p>after</p>`,
  ),
  'timer (segments)': root(
    [Timer],
    `
    <div hamurTimerRoot [duration]="300000">
      <span hamurTimerLabel>Time left to answer</span>
      <time hamurTimerValue>
        <span hamurTimerSegment unit="minutes"></span>
        <span hamurTimerSeparator></span>
        <span hamurTimerSegment unit="seconds"></span>
        <span hamurTimerSegmentLabel unit="seconds"></span>
      </time>
      <button hamurTimerTrigger action="reset">Reset</button>
    </div>
    <p>after</p>`,
  ),
  marquee: root(
    [Marquee],
    `
    <h2 id="partners">Partners</h2>
    <div hamurMarqueeRoot aria-labelledby="partners">
      <button hamurMarqueePlayControl><svg viewBox="0 0 10 10"></svg></button>
      <div hamurMarqueeViewport style="width: 400px; gap: 24px">
        <ng-template hamurMarqueeContent let-props="props">
          <ul [hamurMarqueeContentElement]="props" style="display: flex; gap: 24px">
            <li><a href="#partner-1">Partner 1</a></li>
            <li><a href="#partner-2">Partner 2</a></li>
          </ul>
        </ng-template>
      </div>
    </div>
    <p>after</p>`,
  ),
  'media-player': root(
    [MediaPlayer],
    `
    <div hamurMediaPlayerRoot aria-label="Talk">
      <video hamurMediaPlayerMedia src="talk.mp4" preload="metadata"></video>
      <div hamurMediaPlayerError></div>
      <div hamurMediaPlayerControls>
        <button hamurMediaPlayerPlayButton></button>
        <button hamurMediaPlayerSeekButton [amount]="-10"></button>
        <button hamurMediaPlayerSeekButton></button>
        <div hamurMediaPlayerSeek>
          <div hamurMediaPlayerSeekControl>
            <div hamurMediaPlayerSeekTrack>
              <div hamurMediaPlayerSeekBuffered></div>
              <div hamurMediaPlayerSeekIndicator></div>
              <div hamurMediaPlayerSeekThumb></div>
            </div>
          </div>
        </div>
        <time hamurMediaPlayerTime></time>
        <time hamurMediaPlayerTime type="duration"></time>
        <button hamurMediaPlayerMuteButton></button>
        <div hamurMediaPlayerVolume>
          <div hamurMediaPlayerVolumeControl>
            <div hamurMediaPlayerVolumeTrack>
              <div hamurMediaPlayerVolumeIndicator></div>
              <div hamurMediaPlayerVolumeThumb></div>
            </div>
          </div>
        </div>
        <button hamurMediaPlayerCaptionsButton></button>
        <button hamurMediaPlayerPictureInPictureButton></button>
        <button hamurMediaPlayerFullscreenButton></button>
      </div>
    </div>
    <p>after</p>`,
  ),
  'mention-input': root(
    [MentionInput],
    `
    <ng-container hamurMentionInputRoot defaultValue="Hi @al" [items]="items">
      <textarea hamurMentionInputInput aria-label="Comment"></textarea>
      <ng-template hamurMentionInputPortal>
        <div hamurMentionInputPositioner>
          <div hamurMentionInputPopup>
            <div hamurMentionInputList aria-label="People">
              <ng-template hamurMentionInputCollection let-item>
                <div hamurMentionInputItem [value]="item">{{ item }}</div>
              </ng-template>
            </div>
          </div>
        </div>
      </ng-template>
    </ng-container>
    <p>after</p>`,
    { items: ['Alice', 'Alan', 'Bob'] },
  ),
  'token-field': root(
    [TokenField],
    `
    <ng-container hamurTokenFieldRoot name="message" [defaultValue]="value" [items]="items">
      <div hamurTokenFieldInput aria-label="Message"></div>
      <ng-template hamurTokenFieldPortal>
        <div hamurTokenFieldPositioner>
          <div hamurTokenFieldPopup>
            <div hamurTokenFieldList aria-label="People">
              <ng-template hamurTokenFieldCollection let-item>
                <div hamurTokenFieldItem [value]="item">{{ item }}</div>
              </ng-template>
            </div>
          </div>
        </div>
      </ng-template>
    </ng-container>
    <p>after</p>`,
    {
      items: ['Alice', 'Alan', 'Bob'],
      value: [
        { type: 'text', text: 'Ask ' },
        { type: 'token', text: '@Alice' },
      ],
    },
  ),
  scheduler: root(
    [Scheduler],
    `
    <div
      hamurSchedulerRoot
      defaultView="day"
      defaultDate="2026-11-10"
      today="2026-11-10"
      now="2026-11-10T09:10"
      minTime="09:00"
      maxTime="10:00"
      [events]="events"
    >
      <h2 hamurSchedulerHeading></h2>
      <button hamurSchedulerPrevButton><svg viewBox="0 0 10 10"></svg></button>
      <button hamurSchedulerTodayButton>Today</button>
      <button hamurSchedulerNextButton><svg viewBox="0 0 10 10"></svg></button>
      <div hamurSchedulerGrid>
        <ng-template hamurSchedulerGridContent let-grid>
          <div hamurSchedulerGridHeader>
            <div hamurSchedulerGridRow>
              <div hamurSchedulerHeaderCell></div>
              @for (day of grid.days; track day.date) {
                <div hamurSchedulerHeaderCell [date]="day.date"></div>
              }
            </div>
            <div hamurSchedulerGridRow>
              <div hamurSchedulerRowHeader></div>
              @for (cell of grid.allDay; track cell.date) {
                <div hamurSchedulerSlot [date]="cell.date"></div>
              }
            </div>
          </div>
          <div hamurSchedulerGridBody>
            @for (row of grid.rows; track row.time; let rowIndex = $index) {
              <div hamurSchedulerGridRow>
                <div hamurSchedulerRowHeader [time]="row.hourStart ? row.time : undefined"></div>
                @for (slot of row.slots; track slot.start) {
                  <div hamurSchedulerSlot [start]="slot.start">
                    @for (segment of slot.events; track segment.id) {
                      <div hamurSchedulerEvent [event]="events[0]" [segment]="segment">Standup</div>
                      <button hamurSchedulerMoveHandle [event]="events[0]" [segment]="segment"></button>
                      <button
                        hamurSchedulerResizeHandle
                        edge="end"
                        [event]="events[0]"
                        [segment]="segment"
                      ></button>
                    }
                    @if (grid.now && rowIndex === 0) {
                      <div hamurSchedulerNowIndicator></div>
                    }
                  </div>
                }
              </div>
            }
          </div>
        </ng-template>
      </div>
    </div>
    <p>after</p>`,
    {
      events: [
        { id: 'standup', title: 'Standup', start: '2026-11-10T09:30', end: '2026-11-10T10:00' },
      ],
    },
  ),
  'meter-group': root(
    [MeterGroup],
    `
    <div hamurMeterGroupRoot [value]="[20, 40, 0]" [max]="256">
      <span hamurMeterGroupLabel>Storage</span>
      <span hamurMeterGroupValue></span>
      <div hamurMeterGroupTrack>
        <div hamurMeterGroupIndicator [index]="0"></div>
        <div hamurMeterGroupIndicator [index]="1"></div>
        <div hamurMeterGroupIndicator [index]="2"></div>
      </div>
      <div hamurMeterGroupItem [index]="0">
        <span hamurMeterGroupItemLabel>Apps</span><span hamurMeterGroupItemValue></span>
      </div>
      <div hamurMeterGroupItem [index]="1">
        <span hamurMeterGroupItemLabel>Photos</span><span hamurMeterGroupItemValue></span>
      </div>
      <div hamurMeterGroupItem [index]="2">
        <span hamurMeterGroupItemLabel>System</span><span hamurMeterGroupItemValue></span>
      </div>
    </div>
    <p>after</p>`,
  ),
  'navigation-menu': root([NavigationMenu], NAVIGATION_MENU),
  'navigation-menu (open)': root(
    [NavigationMenu],
    NAVIGATION_MENU.replace(
      '<nav hamurNavigationMenuRoot>',
      '<nav hamurNavigationMenuRoot defaultValue="one">',
    ),
  ),
  'navigation-menu (nested)': root([NavigationMenu], NAVIGATION_MENU_NESTED),
  'navigation-menu (nested, open)': root(
    [NavigationMenu],
    NAVIGATION_MENU_NESTED.replace(
      '<nav hamurNavigationMenuRoot>',
      '<nav hamurNavigationMenuRoot defaultValue="overview">',
    ),
  ),
  'navigation-menu (viewport without a positioner)': root([NavigationMenu], NAVIGATION_MENU_INLINE),
  'navigation-menu (viewport without a positioner, closed)': root(
    [NavigationMenu],
    NAVIGATION_MENU_INLINE.replace(' defaultValue="one"', ''),
  ),
  'number-field': root(
    [NumberField],
    `
    <div hamurNumberFieldRoot [defaultValue]="5" name="amount">
      <div hamurNumberFieldScrubArea><label>Amount</label></div>
      <div hamurNumberFieldGroup>
        <button hamurNumberFieldDecrement>-</button>
        <input hamurNumberFieldInput />
        <button hamurNumberFieldIncrement>+</button>
      </div>
    </div>
    <p>after</p>`,
  ),
  'otp-field': root(
    [OTPField],
    `
    <div hamurOtpFieldRoot name="otp" [length]="3">
      <input hamurOtpFieldInput /><input hamurOtpFieldInput /><input hamurOtpFieldInput />
    </div>
    <p>after</p>`,
  ),
  popover: root([Popover], POPOVER),
  'popover (open)': root([Popover], open(POPOVER)),
  'preview-card': root([PreviewCard], PREVIEW_CARD),
  'preview-card (open)': root([PreviewCard], open(PREVIEW_CARD)),
  progress: root(
    [ProgressRoot, ProgressLabel, ProgressValue, ProgressTrack, ProgressIndicator],
    `
    <div hamurProgressRoot [value]="40">
      <span hamurProgressLabel>Upload</span>
      <span hamurProgressValue></span>
      <div hamurProgressTrack><div hamurProgressIndicator></div></div>
    </div>
    <div hamurProgressRoot [value]="null"><div hamurProgressTrack><div hamurProgressIndicator></div></div></div>
    <p>after</p>`,
  ),
  'progress-group': root(
    [ProgressGroup],
    `
    <div hamurProgressGroupRoot [value]="[30, 20]">
      <span hamurProgressGroupLabel>Upload</span>
      <span hamurProgressGroupValue></span>
      <div hamurProgressGroupTrack>
        <div hamurProgressGroupIndicator [index]="0"></div>
        <div hamurProgressGroupIndicator [index]="1"></div>
      </div>
      <div hamurProgressGroupItem [index]="0">
        <span hamurProgressGroupItemLabel>Photos</span><span hamurProgressGroupItemValue></span>
      </div>
      <div hamurProgressGroupItem [index]="1">
        <span hamurProgressGroupItemLabel>Videos</span><span hamurProgressGroupItemValue></span>
      </div>
    </div>
    <div hamurProgressGroupRoot [value]="null">
      <div hamurProgressGroupTrack><div hamurProgressGroupIndicator [index]="0"></div></div>
      <div hamurProgressGroupItem [index]="0"><span hamurProgressGroupItemLabel>Photos</span></div>
    </div>
    <p>after</p>`,
  ),
  calendar: root(
    [Calendar],
    `
    <div hamurCalendarRoot aria-label="Date" name="date" today="2026-11-07" [defaultValue]="'2026-11-10'">
      <button hamurCalendarPrevButton></button>
      <h2 hamurCalendarHeading></h2>
      <button hamurCalendarNextButton></button>
      <table hamurCalendarGrid #grid="hamurCalendarGrid">
        <thead hamurCalendarGridHeader>
          <tr hamurCalendarGridRow>
            @for (weekday of grid.weekdays(); track weekday.index) {
              <th hamurCalendarHeaderCell [weekday]="weekday.index"></th>
            }
          </tr>
        </thead>
        <tbody hamurCalendarGridBody>
          @for (week of grid.weeks(); track $index) {
            <tr hamurCalendarGridRow>
              @for (day of week; track day.date) {
                <td hamurCalendarCell [date]="day.date"><span hamurCalendarDay></span></td>
              }
            </tr>
          }
        </tbody>
      </table>
    </div>
    <p>after</p>`,
  ),
  'range-calendar': root(
    [RangeCalendar],
    `
    <div hamurRangeCalendarRoot aria-label="Stay" name="stay" today="2026-11-07"
      [defaultValue]="{ start: '2026-11-10', end: '2026-11-13' }">
      <button hamurCalendarPrevButton></button>
      <h2 hamurCalendarHeading></h2>
      <button hamurCalendarNextButton></button>
      <table hamurCalendarGrid #grid="hamurCalendarGrid">
        <thead hamurCalendarGridHeader>
          <tr hamurCalendarGridRow>
            @for (weekday of grid.weekdays(); track weekday.index) {
              <th hamurCalendarHeaderCell [weekday]="weekday.index"></th>
            }
          </tr>
        </thead>
        <tbody hamurCalendarGridBody>
          @for (week of grid.weeks(); track $index) {
            <tr hamurCalendarGridRow>
              @for (day of week; track day.date) {
                <td hamurCalendarCell [date]="day.date"><span hamurCalendarDay></span></td>
              }
            </tr>
          }
        </tbody>
      </table>
    </div>
    <p>after</p>`,
  ),
  // In a Field; the picker as the first part of the page is the compositions after it.
  'date-picker': root(
    [DatePicker, Calendar, Field],
    `
    <div hamurFieldRoot>
      <ng-container hamurDatePickerRoot name="birthday" today="2026-11-07" [defaultValue]="'2026-11-07'">
        <div hamurDatePickerControl aria-label="Birthday">
          <div hamurDatePickerInput></div>
          <button hamurDatePickerClear></button>
          <button hamurDatePickerTrigger>Open</button>
        </div>
      </ng-container>
    </div>
    <p>after</p>`,
  ),
  'date-picker (first part of the page)': root(
    [DatePicker, Calendar],
    `
    <ng-container hamurDatePickerRoot name="birthday" today="2026-11-07" [defaultValue]="'2026-11-07'">
      <div hamurDatePickerControl aria-label="Birthday">
        <div hamurDatePickerInput></div>
        <button hamurDatePickerClear></button>
        <button hamurDatePickerTrigger>Open</button>
      </div>
    </ng-container>
    <p>after</p>`,
  ),
  'date-field (in an ng-container, first part of the page)': root(
    [DateField],
    `
    <ng-container>
      <div hamurDateFieldRoot aria-label="Birthday" name="birthday" [defaultValue]="'2026-11-07'">
        <div hamurDateFieldInput></div>
        <button hamurDateFieldClear></button>
      </div>
    </ng-container>
    <p>after</p>`,
  ),
  'date-picker (in an ng-container, first part of the page)': root(
    [DatePicker, Calendar],
    `
    <ng-container>
      <ng-container hamurDatePickerRoot name="birthday" today="2026-11-07" [defaultValue]="'2026-11-07'">
        <div hamurDatePickerControl aria-label="Birthday">
          <div hamurDatePickerInput></div>
          <button hamurDatePickerClear></button>
          <button hamurDatePickerTrigger>Open</button>
        </div>
      </ng-container>
    </ng-container>
    <p>after</p>`,
  ),
  'date-picker (open)': root(
    [DatePicker, Calendar, Field],
    `
    <div hamurFieldRoot>
      <ng-container hamurDatePickerRoot today="2026-11-07" [defaultOpen]="true">
        <div hamurDatePickerControl aria-label="Birthday">
          <div hamurDatePickerInput></div>
          <button hamurDatePickerTrigger>Open</button>
        </div>
        <ng-template hamurDatePickerPortal>
          <div hamurDatePickerPositioner>
            <div hamurDatePickerPopup>
              <div hamurDatePickerCalendar>
                <h2 hamurCalendarHeading></h2>
            <table hamurCalendarGrid #grid="hamurCalendarGrid">
              <tbody hamurCalendarGridBody>
                @for (week of grid.weeks(); track $index) {
                  <tr hamurCalendarGridRow>
                    @for (day of week; track day.date) {
                      <td hamurCalendarCell [date]="day.date"><span hamurCalendarDay></span></td>
                    }
                  </tr>
                }
              </tbody>
            </table>
              </div>
              <button hamurDatePickerClose>Close</button>
            </div>
          </div>
        </ng-template>
      </ng-container>
    </div>
    <p>after</p>`,
  ),
  'date-range-picker': root(
    [DateRangePicker, Field],
    `
    <div hamurFieldRoot>
      <ng-container hamurDateRangePickerRoot name="stay" today="2026-11-07"
        [defaultValue]="{ start: '2026-11-03', end: '2026-11-09' }">
        <div hamurDateRangePickerControl aria-label="Stay">
          <div hamurDateRangePickerInput type="start"><div hamurDateFieldInput></div></div>
          <span hamurDateRangePickerSeparator>–</span>
          <div hamurDateRangePickerInput type="end"><div hamurDateFieldInput></div></div>
          <button hamurDateRangePickerClear></button>
          <button hamurDatePickerTrigger>Open</button>
        </div>
      </ng-container>
    </div>
    <p>after</p>`,
  ),
  'month-calendar': root(
    [MonthCalendar],
    `
    <div hamurMonthCalendarRoot aria-label="Month" name="month" today="2026-11-07" [defaultValue]="'2026-03'">
      <button hamurMonthCalendarPrevButton></button>
      <h2 hamurMonthCalendarHeading></h2>
      <button hamurMonthCalendarViewTrigger></button>
      <button hamurMonthCalendarNextButton></button>
      <table hamurMonthCalendarMonthGrid #grid="hamurCalendarMonthGrid">
        <tbody hamurMonthCalendarGridBody>
          @for (row of grid.rows(); track $index) {
            <tr hamurMonthCalendarGridRow>
              @for (entry of row; track entry.month) {
                <td hamurMonthCalendarCell [month]="entry.month"><button hamurMonthCalendarMonth></button></td>
              }
            </tr>
          }
        </tbody>
      </table>
      <table hamurMonthCalendarYearGrid #years="hamurCalendarYearGrid">
        <tbody hamurMonthCalendarGridBody>
          @for (row of years.rows(); track $index) {
            <tr hamurMonthCalendarGridRow>
              @for (entry of row; track entry.year) {
                <td hamurMonthCalendarCell [year]="entry.year"><button hamurMonthCalendarYear></button></td>
              }
            </tr>
          }
        </tbody>
      </table>
    </div>
    <p>after</p>`,
  ),
  'month-range-calendar': root(
    [MonthRangeCalendar],
    `
    <div hamurMonthRangeCalendarRoot aria-label="Months" name="months" today="2026-11-07"
      [defaultValue]="{ start: '2026-03', end: '2026-06' }">
      <button hamurMonthRangeCalendarPrevButton></button>
      <h2 hamurMonthRangeCalendarHeading></h2>
      <button hamurMonthRangeCalendarNextButton></button>
      <table hamurMonthRangeCalendarMonthGrid #grid="hamurCalendarMonthGrid">
        <tbody hamurMonthRangeCalendarGridBody>
          @for (row of grid.rows(); track $index) {
            <tr hamurMonthRangeCalendarGridRow>
              @for (entry of row; track entry.month) {
                <td hamurMonthRangeCalendarCell [month]="entry.month"><button hamurMonthRangeCalendarMonth></button></td>
              }
            </tr>
          }
        </tbody>
      </table>
    </div>
    <p>after</p>`,
  ),
  'year-calendar': root(
    [YearCalendar],
    `
    <div hamurYearCalendarRoot aria-label="Year" name="year" today="2026-11-07" [defaultValue]="'2024'">
      <button hamurYearCalendarPrevButton></button>
      <h2 hamurYearCalendarHeading></h2>
      <button hamurYearCalendarNextButton></button>
      <table hamurYearCalendarYearGrid #years="hamurCalendarYearGrid">
        <tbody hamurYearCalendarGridBody>
          @for (row of years.rows(); track $index) {
            <tr hamurYearCalendarGridRow>
              @for (entry of row; track entry.year) {
                <td hamurYearCalendarCell [year]="entry.year"><button hamurYearCalendarYear></button></td>
              }
            </tr>
          }
        </tbody>
      </table>
    </div>
    <p>after</p>`,
  ),
  'year-range-calendar': root(
    [YearRangeCalendar],
    `
    <div hamurYearRangeCalendarRoot aria-label="Years" name="years" today="2026-11-07"
      [defaultValue]="{ start: '2022', end: '2025' }">
      <button hamurYearRangeCalendarPrevButton></button>
      <h2 hamurYearRangeCalendarHeading></h2>
      <button hamurYearRangeCalendarNextButton></button>
      <table hamurYearRangeCalendarYearGrid #years="hamurCalendarYearGrid">
        <tbody hamurYearRangeCalendarGridBody>
          @for (row of years.rows(); track $index) {
            <tr hamurYearRangeCalendarGridRow>
              @for (entry of row; track entry.year) {
                <td hamurYearRangeCalendarCell [year]="entry.year"><button hamurYearRangeCalendarYear></button></td>
              }
            </tr>
          }
        </tbody>
      </table>
    </div>
    <p>after</p>`,
  ),
  'month-picker': root(
    [MonthPicker, Field],
    `
    <div hamurFieldRoot>
      <ng-container hamurMonthPickerRoot name="month" today="2026-11-07" [defaultValue]="'2026-11'">
        <div hamurMonthPickerControl aria-label="Month">
          <div hamurMonthPickerInput></div>
          <button hamurMonthPickerClear></button>
          <button hamurMonthPickerTrigger>Open</button>
        </div>
      </ng-container>
    </div>
    <p>after</p>`,
  ),
  'month-range-picker': root(
    [MonthRangePicker, Field],
    `
    <div hamurFieldRoot>
      <ng-container hamurMonthRangePickerRoot name="months" today="2026-11-07"
        [defaultValue]="{ start: '2026-03', end: '2026-06' }">
        <div hamurMonthRangePickerControl aria-label="Months">
          <div hamurMonthRangePickerInput type="start"><div hamurDateFieldInput></div></div>
          <span hamurMonthRangePickerSeparator>–</span>
          <div hamurMonthRangePickerInput type="end"><div hamurDateFieldInput></div></div>
          <button hamurMonthRangePickerClear></button>
          <button hamurMonthPickerTrigger>Open</button>
        </div>
      </ng-container>
    </div>
    <p>after</p>`,
  ),
  lightbox: root([Lightbox], LIGHTBOX, LIGHTBOX_ITEMS),
  'lightbox (open)': root([Lightbox], open(LIGHTBOX), LIGHTBOX_ITEMS),
  sidebar: root(
    [Sidebar],
    `
    <div hamurSidebarRoot [drawerQuery]="null">
      <button hamurSidebarTrigger></button>
      <div hamurSidebarPanel>
        <div hamurSidebarHeader>Acme</div>
        <div hamurSidebarContent>
          <nav hamurSidebarNav aria-label="Main">
            <div hamurSidebarGroup>
              <div hamurSidebarGroupLabel>Platform</div>
              <button hamurSidebarGroupTrigger>Toggle</button>
              <div hamurSidebarGroupContent>
                <ul hamurSidebarMenu>
                  <li hamurSidebarMenuItem>
                    <a hamurSidebarMenuButton href="#home" [active]="true"><span hamurSidebarMenuLabel>Home</span></a>
                    <span hamurSidebarMenuBadge>3</span>
                    <button hamurSidebarMenuAction>More</button>
                  </li>
                  <li hamurSidebarMenuItem [defaultOpen]="true">
                    <button hamurSidebarSubmenuTrigger><span hamurSidebarMenuLabel>Settings</span></button>
                    <div hamurSidebarSubmenu>
                      <ul hamurSidebarMenu>
                        <li hamurSidebarMenuItem>
                          <a hamurSidebarMenuButton href="#profile"><span hamurSidebarMenuLabel>Profile</span></a>
                        </li>
                      </ul>
                    </div>
                  </li>
                </ul>
              </div>
            </div>
          </nav>
        </div>
        <div hamurSidebarFooter>Account</div>
        <button hamurSidebarClose></button>
      </div>
      <div hamurSidebarResizeHandle></div>
    </div>
    <p>after</p>`,
  ),
  'time-picker': root(
    [TimePicker, Field],
    `
    <div hamurFieldRoot>
      <ng-container hamurTimePickerRoot name="start" locale="en-US" now="09:00" [defaultValue]="'09:30'">
        <div hamurTimePickerControl aria-label="Start time">
          <div hamurTimePickerInput></div>
          <button hamurTimePickerClear></button>
          <button hamurTimePickerTrigger>Open</button>
        </div>
      </ng-container>
    </div>
    <p>after</p>`,
  ),
  'time-range-picker': root(
    [TimeRangePicker, Field],
    `
    <div hamurFieldRoot>
      <ng-container hamurTimeRangePickerRoot name="shift" locale="en-US" now="09:00"
        [defaultValue]="{ start: '09:00', end: '17:00' }">
        <div hamurTimeRangePickerControl aria-label="Shift">
          <div hamurTimeRangePickerInput type="start"><div hamurDateFieldInput></div></div>
          <span hamurTimeRangePickerSeparator>–</span>
          <div hamurTimeRangePickerInput type="end"><div hamurDateFieldInput></div></div>
          <button hamurTimeRangePickerClear></button>
          <button hamurTimePickerTrigger>Open</button>
        </div>
      </ng-container>
    </div>
    <p>after</p>`,
  ),
  'year-picker': root(
    [YearPicker, Field],
    `
    <div hamurFieldRoot>
      <ng-container hamurYearPickerRoot name="year" today="2026-11-07" [defaultValue]="'2026'">
        <div hamurYearPickerControl aria-label="Year">
          <div hamurYearPickerInput></div>
          <button hamurYearPickerClear></button>
          <button hamurYearPickerTrigger>Open</button>
        </div>
      </ng-container>
    </div>
    <p>after</p>`,
  ),
  'year-range-picker': root(
    [YearRangePicker, Field],
    `
    <div hamurFieldRoot>
      <ng-container hamurYearRangePickerRoot name="years" today="2026-11-07"
        [defaultValue]="{ start: '2022', end: '2025' }">
        <div hamurYearRangePickerControl aria-label="Years">
          <div hamurYearRangePickerInput type="start"><div hamurDateFieldInput></div></div>
          <span hamurYearRangePickerSeparator>–</span>
          <div hamurYearRangePickerInput type="end"><div hamurDateFieldInput></div></div>
          <button hamurYearRangePickerClear></button>
          <button hamurYearPickerTrigger>Open</button>
        </div>
      </ng-container>
    </div>
    <p>after</p>`,
  ),
  'month-field': root(
    [MonthField],
    `
    <div hamurMonthFieldRoot aria-label="Month" name="month" [defaultValue]="'2026-11'">
      <div hamurMonthFieldInput></div>
      <button hamurMonthFieldClear></button>
    </div>
    <p>after</p>`,
  ),
  'year-field': root(
    [YearField],
    `
    <div hamurYearFieldRoot aria-label="Year" name="year" [defaultValue]="'2026'">
      <div hamurYearFieldInput></div>
      <button hamurYearFieldClear></button>
    </div>
    <p>after</p>`,
  ),
  'date-field': root(
    [DateField],
    `
    <div hamurDateFieldRoot aria-label="Birthday" name="birthday" [defaultValue]="'2026-11-07'">
      <div hamurDateFieldInput></div>
      <button hamurDateFieldClear></button>
    </div>
    <p>after</p>`,
  ),
  'date-field (template segments)': root(
    [DateField],
    `
    <div hamurDateFieldRoot aria-label="Birthday" name="birthday">
      <div hamurDateFieldInput #input="hamurDateFieldInput">
        @for (segment of input.segments(); track segment.index) {
          @if (segment.editable) {
            <input hamurDateFieldSegment [segment]="segment" />
          } @else {
            <span hamurDateFieldSegment [segment]="segment"></span>
          }
        }
      </div>
    </div>
    <p>after</p>`,
  ),
  'time-field': root(
    [TimeField],
    `
    <div hamurTimeFieldRoot aria-label="Time" name="time" [defaultValue]="'14:30'" [hourCycle]="12">
      <div hamurTimeFieldInput></div>
    </div>
    <p>after</p>`,
  ),
  'duration-field': root(
    [DurationField],
    `
    <div hamurDurationFieldRoot aria-label="Length" name="length" [defaultValue]="'PT1H30M'">
      <div hamurDurationFieldInput></div>
    </div>
    <p>after</p>`,
  ),
  'date-time-field': root(
    [DateTimeField],
    `
    <div hamurDateTimeFieldRoot aria-label="Meeting" name="at" [defaultValue]="'2026-11-07T09:05'">
      <div hamurDateTimeFieldInput></div>
    </div>
    <p>after</p>`,
  ),
  listbox: root(
    [Listbox],
    `
    <div hamurListboxRoot aria-label="Fruits" name="fruit" [defaultValue]="'banana'">
      <div hamurListboxItem value="apple"><div hamurListboxItemText>Apple</div></div>
      <div hamurListboxItem value="banana">
        <div hamurListboxItemText>Banana</div><span hamurListboxItemIndicator></span>
      </div>
    </div>
    <p>after</p>`,
  ),
  pagination: root(
    [Pagination],
    `
    <nav hamurPaginationRoot [itemCount]="95" [defaultValue]="3" [defaultPageSize]="20">
      <button hamurPaginationPrevious></button>
      <ng-template hamurPaginationCollection let-entry>
        @if (entry.type === 'page') {
          <button hamurPaginationItem [value]="entry.value">{{ entry.value }}</button>
        } @else {
          <span hamurPaginationEllipsis></span>
        }
      </ng-template>
      <button hamurPaginationNext></button>
      <select hamurPaginationPageSize></select>
      <div hamurPaginationStatus></div>
    </nav>
    <p>after</p>`,
  ),
  rating: root(
    [Rating, RatingDisplay],
    `
    <div hamurRatingRoot aria-label="Rating" name="rating" [step]="0.5" [defaultValue]="2.5">
      <span hamurRatingItem [value]="1">★</span>
      <span hamurRatingItem [value]="2">★</span>
      <span hamurRatingItem [value]="3">★</span>
      <span hamurRatingItem [value]="4" disabled>★</span>
      <span hamurRatingItem [value]="5">★</span>
      <button hamurRatingClear></button>
      <span hamurRatingValue></span>
    </div>
    <div hamurRatingDisplayRoot [value]="4.3">
      <span hamurRatingDisplayItem [index]="1">★</span>
      <span hamurRatingDisplayItem [index]="2">★</span>
      <span hamurRatingDisplayItem [index]="3">★</span>
      <span hamurRatingDisplayItem [index]="4">★</span>
      <span hamurRatingDisplayItem [index]="5">★</span>
    </div>
    <p>after</p>`,
  ),
  carousel: root(
    [Carousel],
    `
    <div hamurCarouselRoot aria-label="Featured" [defaultValue]="1" [autoplay]="true">
      <button hamurCarouselAutoplayControl></button>
      <button hamurCarouselPrevious></button>
      <button hamurCarouselNext></button>
      <div hamurCarouselViewport [renderBeforeHydration]="true">
        <div hamurCarouselSlide>One</div>
        <div hamurCarouselSlide>Two</div>
        <div hamurCarouselSlide>Three</div>
      </div>
      <div hamurCarouselTabList #tabList="hamurCarouselTabList">
        @for (page of tabList.pages(); track page.index) {
          <button hamurCarouselTab [page]="page.index"></button>
        }
      </div>
      <span hamurCarouselValue></span>
    </div>
    <p>after</p>`,
  ),
  'color-picker': root(
    [ColorPicker, ColorSwatchPicker],
    `
    <div hamurColorPickerRoot aria-label="Background" name="color" locale="en-US" defaultValue="#6699cc">
      <div hamurColorPickerArea><div hamurColorPickerAreaThumb></div></div>
      <div hamurColorPickerChannelSlider channel="hue"><div hamurColorPickerChannelSliderThumb></div></div>
      <div hamurColorPickerChannelSlider channel="alpha"><div hamurColorPickerChannelSliderThumb></div></div>
      <input hamurColorPickerInput />
      <input hamurColorPickerChannelInput channel="red" />
      <div hamurColorSwatchPickerRoot aria-label="Presets">
        <span hamurColorSwatchPickerItem value="#ff0000"></span>
        <span hamurColorSwatchPickerItem value="#6699cc"></span>
      </div>
      <div hamurColorPickerSwatch></div>
      <span hamurColorPickerValue></span>
    </div>
    <p>after</p>`,
  ),
  'color-picker (popup)': root(
    [ColorPicker],
    `
    <div hamurColorPickerRoot aria-label="Background" defaultValue="#6699cc">
      <button hamurColorPickerTrigger><div hamurColorPickerSwatch></div></button>
      <ng-template hamurColorPickerPortal>
        <div hamurColorPickerPositioner>
          <div hamurColorPickerPopup>
            <div hamurColorPickerWheel><div hamurColorPickerWheelThumb></div></div>
            <button hamurColorPickerClose>Done</button>
          </div>
        </div>
      </ng-template>
    </div>
    <p>after</p>`,
  ),
  'color-swatch': root(
    [ColorSwatch, ColorSwatchPicker],
    `
    <div hamurColorSwatchRoot color="#ff000080"></div>
    <div hamurColorSwatchRoot [color]="null"></div>
    <div hamurColorSwatchPickerRoot aria-label="Presets" name="preset" defaultValue="#00ff00">
      <span hamurColorSwatchPickerItem value="#ff0000"></span>
      <span hamurColorSwatchPickerItem value="#00ff00"></span>
      <span hamurColorSwatchPickerItem value="#0000ff" disabled></span>
    </div>
    <p>after</p>`,
  ),
  'rating-field': root(
    [Field, Rating],
    `
    <div hamurFieldRoot name="stay">
      <label hamurFieldLabel>Rate your stay</label>
      <div hamurRatingRoot required>
        @for (face of ['Bad', 'Okay', 'Good']; track face; let index = $index) {
          <span hamurRatingItem [value]="index + 1" [attr.aria-label]="face"></span>
        }
      </div>
    </div>
    <p>after</p>`,
  ),
  'file-upload': root(
    [FileUpload, Field],
    `
    <div hamurFieldRoot name="attachments">
      <label hamurFieldLabel>Attachments</label>
      <div hamurFileUploadRoot multiple accept="image/*,.pdf" [maxFiles]="3" [defaultValue]="files">
        <div hamurFileUploadDropzone>
          Drag files here
          <button hamurFileUploadTrigger>Browse</button>
        </div>
        <ul hamurFileUploadList #list="hamurFileUploadList">
          @for (file of list.files(); track file) {
            <li hamurFileUploadItem [file]="file">
              <img hamurFileUploadItemPreview />
              <span hamurFileUploadItemName></span>
              <span hamurFileUploadItemSize></span>
              <button hamurFileUploadItemRemove></button>
            </li>
          }
        </ul>
        <ul hamurFileUploadList rejected></ul>
        <button hamurFileUploadClear></button>
      </div>
      <p hamurFieldDescription>PDF or images</p>
    </div>
    <p>after</p>`,
    { files: [new File(['%PDF'], 'report.pdf', { type: 'application/pdf', lastModified: 1 })] },
  ),
  tree: root(
    [Tree],
    `
    <div hamurTreeRoot aria-label="Files" name="file" [defaultExpanded]="['src']" defaultValue="index">
      <div hamurTreeItem value="src">
        <div hamurTreeItemContent>
          <span hamurTreeItemToggle></span>
          <span hamurTreeItemText>src</span>
        </div>
        <div hamurTreeGroup>
          <div hamurTreeItem value="index">
            <div hamurTreeItemContent><span hamurTreeItemText>index.ts</span></div>
          </div>
          <div hamurTreeItem value="util" disabled>
            <div hamurTreeItemContent><span hamurTreeItemText>util.ts</span></div>
          </div>
        </div>
      </div>
      <div hamurTreeItem value="docs">
        <div hamurTreeItemContent>
          <span hamurTreeItemToggle></span>
          <span hamurTreeItemText>docs</span>
        </div>
        <div hamurTreeGroup>
          <div hamurTreeItem value="guide">
            <div hamurTreeItemContent><span hamurTreeItemText>guide.md</span></div>
          </div>
        </div>
      </div>
    </div>
    <p>after</p>`,
  ),
  'grid-list': root(
    [GridList],
    `
    <div hamurGridListRoot aria-label="Files" selectable multiple [defaultValue]="['notes']" allowMove>
      <div hamurGridListGroup>
        <div hamurGridListGroupLabel>Documents</div>
        <div hamurGridListItem value="report">
          <div hamurGridListItemContent>
            <span hamurGridListItemIndicator></span>
            <span hamurGridListItemHandle></span>
            <span hamurGridListItemText>Report.pdf</span>
            <span hamurGridListItemDescription>2 MB</span>
            <button type="button">Share</button>
          </div>
        </div>
        <div hamurGridListItem value="notes">
          <div hamurGridListItemContent>
            <span hamurGridListItemIndicator></span>
            <span hamurGridListItemText>Notes.txt</span>
          </div>
        </div>
      </div>
      <div hamurGridListItem value="photo" disabled>
        <div hamurGridListItemContent><span hamurGridListItemText>Photo.png</span></div>
      </div>
      <div hamurGridListEmpty>No files</div>
    </div>
    <p>after</p>`,
  ),
  'grid-list (empty)': root(
    [GridList],
    `
    <div hamurGridListRoot aria-label="Files">
      <div hamurGridListEmpty><button type="button">Add a file</button></div>
    </div>
    <p>after</p>`,
  ),
  'data-table': root(
    [DataTable],
    `
    <table hamurDataTableRoot grid selectable multiple [defaultValue]="['grace']" [defaultSort]="{ column: 'name', direction: 'ascending' }">
      <caption hamurDataTableCaption>Members</caption>
      <thead hamurDataTableHeader>
        <tr hamurDataTableRow>
          <th hamurDataTableColumnHeader>
            <span hamurDataTableSelectAllCheckbox><span hamurDataTableCheckboxIndicator></span></span>
          </th>
          <th hamurDataTableColumnHeader column="name">
            <button hamurDataTableSortTrigger>Name<span hamurDataTableSortIndicator></span></button>
          </th>
          <th hamurDataTableColumnHeader column="role">Role</th>
        </tr>
      </thead>
      <tbody hamurDataTableBody>
        <tr hamurDataTableRow value="ada">
          <td hamurDataTableCell>
            <span hamurDataTableRowCheckbox><span hamurDataTableCheckboxIndicator></span></span>
          </td>
          <th hamurDataTableRowHeader>Ada Lovelace</th>
          <td hamurDataTableCell><button type="button">Edit</button></td>
        </tr>
        <tr hamurDataTableRow value="grace" disabled>
          <td hamurDataTableCell>
            <span hamurDataTableRowCheckbox><span hamurDataTableCheckboxIndicator></span></span>
          </td>
          <th hamurDataTableRowHeader>Grace Hopper</th>
          <td hamurDataTableCell>Editor</td>
        </tr>
        <tr hamurDataTableEmpty><td hamurDataTableCell colspan="3">No members</td></tr>
      </tbody>
      <tfoot hamurDataTableFooter>
        <tr hamurDataTableRow>
          <td hamurDataTableCell></td>
          <td hamurDataTableCell>Total</td>
          <td hamurDataTableCell>2 members</td>
        </tr>
      </tfoot>
    </table>
    <p>after</p>`,
  ),
  'data-table (empty)': root(
    [DataTable],
    `
    <table hamurDataTableRoot aria-label="Members">
      <thead hamurDataTableHeader>
        <tr hamurDataTableRow><th hamurDataTableColumnHeader column="name">Name</th></tr>
      </thead>
      <tbody hamurDataTableBody>
        <tr hamurDataTableEmpty>
          <td hamurDataTableCell><button type="button">Add a member</button></td>
        </tr>
      </tbody>
    </table>
    <p>after</p>`,
  ),
  treegrid: root(
    [Treegrid],
    `
    <table hamurTreegridRoot #grid="hamurTreegridRoot" selectable multiple [items]="items" [getItemChildren]="getChildren" [defaultExpanded]="['src']" [defaultValue]="['readme']" [defaultSort]="{ column: 'name', direction: 'ascending' }" [columnCount]="2">
      <caption hamurTreegridCaption>Files</caption>
      <thead hamurTreegridHeader>
        <tr hamurTreegridRow>
          <th hamurTreegridColumnHeader column="name" [columnIndex]="0">
            <span hamurTreegridSelectAllCheckbox><span hamurTreegridCheckboxIndicator></span></span>
            <button hamurTreegridSortTrigger>Name<span hamurTreegridSortIndicator></span></button>
          </th>
          <th hamurTreegridColumnHeader [columnIndex]="1">Size</th>
        </tr>
      </thead>
      <tbody hamurTreegridBody>
        @for (row of grid.rows(); track row.value) {
          <tr hamurTreegridRow [row]="row">
            <th hamurTreegridRowHeader [columnIndex]="0">
              <span hamurTreegridRowToggle></span>
              <span hamurTreegridRowCheckbox><span hamurTreegridCheckboxIndicator></span></span>
              {{ row.value }}
            </th>
            <td hamurTreegridCell [columnIndex]="1">1 KB</td>
          </tr>
        }
        <tr hamurTreegridEmpty><td hamurTreegridCell [columnIndex]="0" colspan="2">No files</td></tr>
      </tbody>
      <tfoot hamurTreegridFooter>
        <tr hamurTreegridRow><td hamurTreegridCell [columnIndex]="0">Total</td><td hamurTreegridCell [columnIndex]="1">3 files</td></tr>
      </tfoot>
    </table>
    <p>after</p>`,
    {
      items: ['src', 'readme'],
      getChildren: (item: string) => (item === 'src' ? ['app', 'lib'] : undefined),
    },
  ),
  'treegrid (empty)': root(
    [Treegrid],
    `
    <table hamurTreegridRoot aria-label="Files" [items]="[]">
      <thead hamurTreegridHeader>
        <tr hamurTreegridRow><th hamurTreegridColumnHeader column="name">Name</th></tr>
      </thead>
      <tbody hamurTreegridBody>
        <tr hamurTreegridEmpty>
          <td hamurTreegridCell><button type="button">Add a file</button></td>
        </tr>
      </tbody>
    </table>
    <p>after</p>`,
  ),
  stepper: root(
    [Stepper, Field],
    `
    <div hamurStepperRoot defaultValue="shipping">
      <ol hamurStepperList aria-label="Checkout">
        <li hamurStepperItem value="address">
          <button hamurStepperTrigger>
            <span hamurStepperIndicator></span>
            <span hamurStepperTitle>Address</span>
            <span hamurStepperDescription>Where to send it</span>
          </button>
          <div hamurStepperSeparator></div>
          <div hamurStepperPanel value="address">
            <div hamurFieldRoot name="street">
              <label hamurFieldLabel>Street</label>
              <input hamurFieldControl required />
            </div>
          </div>
        </li>
        <li hamurStepperItem value="shipping" optional>
          <button hamurStepperTrigger>
            <span hamurStepperIndicator></span>
            <span hamurStepperTitle>Shipping</span>
          </button>
          <div hamurStepperPanel value="shipping"><p>Shipping details</p></div>
        </li>
        <li hamurStepperItem value="review">
          <span hamurStepperIndicator></span>
          <span hamurStepperTitle>Review</span>
          <div hamurStepperPanel value="review" [keepMounted]="false"><p>Review details</p></div>
        </li>
      </ol>
      <button hamurStepperPrevious>Back</button>
      <button hamurStepperNext>Continue</button>
      <span hamurStepperValue></span>
    </div>
    <p>after</p>`,
  ),
  'stepper (tabs)': root(
    [Stepper],
    `
    <div hamurStepperRoot pattern="tabs" orientation="vertical" defaultValue="b">
      <ol hamurStepperList aria-label="Steps">
        <li hamurStepperItem value="a"><button hamurStepperTrigger>A</button></li>
        <li hamurStepperItem value="b"><button hamurStepperTrigger>B</button></li>
        <li hamurStepperItem value="c" disabled><button hamurStepperTrigger>C</button></li>
      </ol>
      <div hamurStepperPanel value="a">Panel A</div>
      <div hamurStepperPanel value="b">Panel B</div>
      <div hamurStepperPanel value="c" [keepMounted]="false">Panel C</div>
    </div>
    <p>after</p>`,
  ),
  'tags-input': root(
    [TagsInput, Field],
    `
    <div hamurFieldRoot name="topics">
      <label hamurFieldLabel>Topics</label>
      <div hamurTagsInputRoot [defaultValue]="['react', 'vue', 'svelte']">
        <div hamurTagsInputList>
          <div hamurTagsInputTag value="react" disabled>
            <div hamurTagsInputTagContent>
              <span hamurTagsInputTagText></span>
              <input hamurTagsInputTagEditInput />
              <button hamurTagsInputTagRemove>×</button>
            </div>
          </div>
          <div hamurTagsInputTag value="vue">
            <div hamurTagsInputTagContent>
              <span hamurTagsInputTagText></span>
              <input hamurTagsInputTagEditInput />
              <button hamurTagsInputTagRemove>×</button>
            </div>
          </div>
          <div hamurTagsInputTag value="svelte">
            <div hamurTagsInputTagContent>
              <span hamurTagsInputTagText></span>
              <input hamurTagsInputTagEditInput />
              <button hamurTagsInputTagRemove>×</button>
            </div>
          </div>
        </div>
        <input hamurTagsInputInput />
        <button hamurTagsInputClear aria-label="Clear all"></button>
      </div>
    </div>
    <p>after</p>`,
  ),
  editable: root(
    [Editable, Field],
    `
    <div hamurFieldRoot name="displayName">
      <label hamurFieldLabel>Display name</label>
      <div hamurEditableRoot defaultValue="Jane Doe">
        <span hamurEditablePreview></span>
        <input hamurEditableInput />
        <button hamurEditableEditTrigger>Edit</button>
        <button hamurEditableSubmitTrigger>Save</button>
        <button hamurEditableCancelTrigger>Cancel</button>
      </div>
    </div>
    <div hamurEditableRoot defaultValue="Ada" defaultEditing>
      <span hamurEditablePreview></span>
      <textarea hamurEditableInput aria-label="Bio"></textarea>
    </div>
    <p>after</p>`,
  ),
  'tag-group': root(
    [TagGroup],
    `
    <div hamurTagGroupRoot aria-label="Filters" selectable multiple [defaultValue]="['bug']">
      <div hamurTagGroupTag value="open" disabled>
        <div hamurTagGroupTagContent><span hamurTagGroupTagText>Open</span></div>
      </div>
      <div hamurTagGroupTag value="bug">
        <div hamurTagGroupTagContent><span hamurTagGroupTagText>Bug</span></div>
      </div>
      <div hamurTagGroupEmpty>No filters</div>
    </div>
    <p>after</p>`,
  ),
  'tree-select': root(
    [TreeSelect, Field],
    `
    <div hamurFieldRoot name="folder">
      <label hamurFieldLabel>Folder</label>
      <ng-container hamurTreeSelectRoot defaultValue="src" [items]="['src', 'docs']">
        <button hamurTreeSelectTrigger>
          <span hamurTreeSelectValue placeholder="Choose"></span>
          <span hamurTreeSelectIcon></span>
        </button>
      </ng-container>
    </div>
    <p>after</p>`,
  ),
  'tree-select (open)': root(
    [TreeSelect, Field],
    `
    <div hamurFieldRoot name="folder">
      <label hamurFieldLabel>Folder</label>
      <ng-container hamurTreeSelectRoot [defaultOpen]="true" [defaultExpanded]="['src']">
        <button hamurTreeSelectTrigger>
          <span hamurTreeSelectValue placeholder="Choose"></span>
          <span hamurTreeSelectIcon></span>
        </button>
        <ng-template hamurTreeSelectPortal>
          <div hamurTreeSelectPositioner>
            <div hamurTreeSelectPopup>
              <input hamurTreeSelectInput aria-label="Filter" />
              <div hamurTreeSelectTree>
                <div hamurTreeSelectItem value="src">
                  <div hamurTreeSelectItemContent>
                    <span hamurTreeSelectItemToggle></span>
                    <span hamurTreeSelectItemText>src</span>
                  </div>
                  <div hamurTreeSelectGroup>
                    <div hamurTreeSelectItem value="index">
                      <div hamurTreeSelectItemContent>
                        <span hamurTreeSelectItemText>index.ts</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div hamurTreeSelectEmpty>No folders</div>
            </div>
          </div>
        </ng-template>
      </ng-container>
    </div>
    <p>after</p>`,
  ),
  radio: root(
    [RadioGroup, Radio],
    `
    <div hamurRadioGroup defaultValue="a" name="choice">
      <label><span hamurRadioRoot value="a"><span hamurRadioIndicator></span></span> A</label>
      <label><span hamurRadioRoot value="b"><span hamurRadioIndicator></span></span> B</label>
    </div>
    <p>after</p>`,
  ),
  'segment-group': root(
    [SegmentGroup],
    `
    <div hamurSegmentGroupRoot aria-label="View" defaultValue="week" name="view">
      <span hamurSegmentGroupIndicator></span>
      <span hamurSegmentGroupItem value="day">Day</span>
      <span hamurSegmentGroupItem value="week">Week</span>
      <span hamurSegmentGroupItem value="month">Month</span>
    </div>
    <p>after</p>`,
  ),
  'segment-group (before hydration)': root(
    [SegmentGroup],
    `
    <div hamurSegmentGroupRoot aria-label="View" defaultValue="week" name="view">
      <span hamurSegmentGroupIndicator [renderBeforeHydration]="true"></span>
      <span hamurSegmentGroupItem value="day">Day</span>
      <span hamurSegmentGroupItem value="week">Week</span>
    </div>
    <p>after</p>`,
  ),
  'transfer-list': root(
    [TransferList],
    `
    <div hamurTransferListRoot aria-label="Upgrades" name="upgrades" [items]="items" [defaultValue]="chosen">
      <div hamurTransferListSource>
        <div hamurTransferListLabel>Available</div>
        <div hamurTransferListList #source="hamurTransferListList">
          @for (item of source.shown(); track item) {
            <div hamurTransferListItem [value]="item"><div hamurTransferListItemText>{{ item }}</div></div>
          }
        </div>
        <div hamurTransferListEmpty>No items available</div>
      </div>
      <button hamurTransferListAction action="moveToTarget">Add</button>
      <button hamurTransferListAction action="moveToSource">Remove</button>
      <div hamurTransferListTarget>
        <div hamurTransferListLabel>Chosen</div>
        <div hamurTransferListList #target="hamurTransferListList">
          @for (item of target.shown(); track item) {
            <div hamurTransferListItem [value]="item"><div hamurTransferListItemText>{{ item }}</div></div>
          }
        </div>
        <div hamurTransferListEmpty>No items chosen</div>
      </div>
    </div>
    <p>after</p>`,
    { items: ['Leather seats', 'Sunroof', 'Tow hitch'], chosen: ['Sunroof'] },
  ),
  'masked-input': root(
    [MaskedInput, Field],
    `
    <div hamurFieldRoot>
      <label hamurFieldLabel>Phone number</label>
      <div hamurMaskedInputRoot name="phone" mask="(999) 999-9999" defaultValue="555123">
        <input hamurMaskedInputInput autocomplete="tel-national" />
        <span hamurMaskedInputGuide></span>
      </div>
      <p hamurFieldDescription>10-digit phone number</p>
    </div>
    <p>after</p>`,
  ),
  'payment-card': root(
    [PaymentCard, Field],
    `
    <div hamurPaymentCardRoot>
      <div hamurFieldRoot name="number">
        <label hamurFieldLabel>Card number</label>
        <input hamurPaymentCardNumber defaultValue="4111111111111111" />
        <p hamurFieldDescription><span hamurPaymentCardBrand></span></p>
      </div>
      <input hamurPaymentCardExpiry aria-label="Expiry date (MM/YY)" defaultValue="1229" />
      <input hamurPaymentCardCvc aria-label="Security code" />
    </div>
    <p>after</p>`,
  ),
  'currency-input': root(
    [CurrencyInput, Field],
    `
    <div hamurFieldRoot>
      <label hamurFieldLabel>Price</label>
      <div hamurCurrencyInputRoot name="price" currency="USD" locale="en-US" min="0" defaultValue="1234.5">
        <input hamurCurrencyInputInput />
      </div>
      <p hamurFieldDescription>In US dollars</p>
    </div>
    <p>after</p>`,
  ),
  'availability-grid': root(
    [AvailabilityGrid],
    `
    <div hamurAvailabilityGridRoot minTime="09:00" maxTime="12:00" [slotDuration]="60" [days]="[1, 2]" [defaultValue]="value" name="times">
      <table hamurAvailabilityGridGrid #grid="hamurAvailabilityGridGrid">
        <thead hamurAvailabilityGridGridHeader>
          <tr hamurAvailabilityGridGridRow>
            <td></td>
            @for (day of grid.layout().days; track day.day) {
              <th hamurAvailabilityGridDayHeader [day]="day.day"></th>
            }
          </tr>
        </thead>
        <tbody hamurAvailabilityGridGridBody>
          @for (row of grid.layout().rows; track row.time) {
            <tr hamurAvailabilityGridGridRow>
              <th hamurAvailabilityGridTimeHeader [time]="row.time"></th>
              @for (day of grid.layout().days; track day.day) {
                <td hamurAvailabilityGridCell [day]="day.day" [time]="row.time"></td>
              }
            </tr>
          }
        </tbody>
      </table>
      <div hamurAvailabilityGridActiveCell></div>
      <div hamurAvailabilityGridLegend>
        @for (level of [0, 1, 2, 3, 4]; track level) {
          <span hamurAvailabilityGridLegendItem [level]="level"></span>
        }
      </div>
    </div>
    <p>after</p>`,
    { value: [{ day: 1, start: '09:00', end: '11:00' }] },
  ),
  'calendar-heatmap': root(
    [CalendarHeatmap],
    `
    <div hamurCalendarHeatmapRoot start="2026-01-01" end="2026-03-31" today="2026-03-10" selectionMode="range" [data]="data">
      <div hamurCalendarHeatmapViewport>
        <table hamurCalendarHeatmapGrid #grid="hamurCalendarHeatmapGrid">
          <caption hamurCalendarHeatmapCaption>Activity</caption>
          <thead hamurCalendarHeatmapGridHeader>
            <tr hamurCalendarHeatmapGridRow>
              <td hamurCalendarHeatmapCornerCell></td>
              @for (month of grid.layout().months; track month.month) {
                <th hamurCalendarHeatmapMonthHeader [month]="month.month"></th>
              }
            </tr>
          </thead>
          <tbody hamurCalendarHeatmapGridBody>
            @for (row of grid.layout().rows; track row.key) {
              <tr hamurCalendarHeatmapGridRow>
                <th hamurCalendarHeatmapWeekdayHeader [weekday]="row.weekday!.weekday"></th>
                @for (day of row.days; track day.date) {
                  <td hamurCalendarHeatmapCell [date]="day.date"></td>
                }
              </tr>
            }
          </tbody>
        </table>
      </div>
      <div hamurCalendarHeatmapLegend>
        @for (level of [0, 1, 2, 3, 4]; track level) {
          <span hamurCalendarHeatmapLegendItem [level]="level"></span>
        }
      </div>
      <div hamurCalendarHeatmapActiveDay></div>
    </div>
    <p>after</p>`,
    { data: { '2026-01-05': 3, '2026-02-10': 9, '2026-03-10': 6 } },
  ),
  'week-calendar': root(
    [WeekCalendar, Field],
    `
    <div hamurFieldRoot>
      <label hamurFieldLabel>Reporting week</label>
      <div hamurWeekCalendarRoot name="week" today="2026-11-11" [defaultValue]="'2026-11-11'">
        <button hamurWeekCalendarPrevButton></button>
        <h2 hamurWeekCalendarHeading></h2>
        <button hamurWeekCalendarNextButton></button>
        <table hamurWeekCalendarGrid #grid="hamurWeekCalendarGrid">
            <thead hamurWeekCalendarGridHeader>
              <tr hamurWeekCalendarGridRow>
                <th hamurWeekCalendarWeekNumberHeaderCell>Wk</th>
                @for (weekday of grid.weekdays(); track weekday.index) {
                  <th hamurWeekCalendarHeaderCell [weekday]="weekday.index"></th>
                }
              </tr>
            </thead>
            <tbody hamurWeekCalendarGridBody>
              @for (entry of grid.weeks(); track entry.week.start) {
                <tr hamurWeekCalendarRow [value]="entry.week.start">
                  <th hamurWeekCalendarWeekNumber></th>
                  @for (day of entry.days; track day.date) {
                    <td hamurWeekCalendarCell [date]="day.date"><span hamurWeekCalendarDay></span></td>
                  }
                </tr>
              }
            </tbody>
          </table>
      </div>
    </div>
    <p>after</p>`,
  ),
  'week-picker': root(
    [WeekPicker, WeekCalendar, Field],
    `
    <div hamurFieldRoot>
      <label hamurFieldLabel>Reporting week</label>
      <ng-container hamurWeekPickerRoot name="week" today="2026-11-11" [defaultValue]="'2026-11-11'">
        <button hamurWeekPickerTrigger><span hamurWeekPickerValue></span></button>
      </ng-container>
    </div>
    <p>after</p>`,
  ),
  'week-picker (open)': root(
    [WeekPicker, WeekCalendar, Field],
    `
    <div hamurFieldRoot>
      <label hamurFieldLabel>Reporting week</label>
      <ng-container hamurWeekPickerRoot today="2026-11-11" [defaultOpen]="true">
        <button hamurWeekPickerTrigger><span hamurWeekPickerValue></span></button>
        <ng-template hamurWeekPickerPortal>
          <div hamurWeekPickerPositioner>
            <div hamurWeekPickerPopup>
              <div hamurWeekPickerCalendar>
                <h2 hamurWeekCalendarHeading></h2>
          <table hamurWeekCalendarGrid #grid="hamurWeekCalendarGrid">
            <thead hamurWeekCalendarGridHeader>
              <tr hamurWeekCalendarGridRow>
                <th hamurWeekCalendarWeekNumberHeaderCell>Wk</th>
                @for (weekday of grid.weekdays(); track weekday.index) {
                  <th hamurWeekCalendarHeaderCell [weekday]="weekday.index"></th>
                }
              </tr>
            </thead>
            <tbody hamurWeekCalendarGridBody>
              @for (entry of grid.weeks(); track entry.week.start) {
                <tr hamurWeekCalendarRow [value]="entry.week.start">
                  <th hamurWeekCalendarWeekNumber></th>
                  @for (day of entry.days; track day.date) {
                    <td hamurWeekCalendarCell [date]="day.date"><span hamurWeekCalendarDay></span></td>
                  }
                </tr>
              }
            </tbody>
          </table>
              </div>
              <button hamurWeekPickerClose>Close</button>
            </div>
          </div>
        </ng-template>
      </ng-container>
    </div>
    <p>after</p>`,
  ),
  'textarea-autosize': root(
    [TextareaAutosize, Field],
    `
    <div hamurFieldRoot>
      <label hamurFieldLabel>Message</label>
      <textarea
        hamurTextareaAutosize
        name="message"
        [minRows]="2"
        [maxRows]="6"
        placeholder="Write a message"
      ></textarea>
    </div>
    <p>after</p>`,
  ),
  'prompt-input': root(
    [PromptInput],
    `
    <form hamurPromptInputRoot [history]="['first']">
      <textarea hamurPromptInputInput aria-label="Message" placeholder="Ask anything" [maxRows]="6"></textarea>
      <button hamurPromptInputSubmit></button>
    </form>
    <form hamurPromptInputRoot submitMode="mod-enter" status="streaming">
      <textarea hamurPromptInputInput aria-label="Message" defaultValue="Draft"></textarea>
      <button hamurPromptInputSubmit>Stop</button>
    </form>
    <p>after</p>`,
  ),
  'inline-completion': root(
    [InlineCompletion, PromptInput],
    `
    <div hamurInlineCompletionRoot>
      <textarea hamurInlineCompletionInput aria-label="Reply" defaultValue="Hello"></textarea>
      <div hamurInlineCompletionGhost></div>
      <button hamurInlineCompletionAccept>Accept</button>
    </div>
    <div hamurInlineCompletionRoot defaultSuggestion=" world">
      <form hamurPromptInputRoot>
        <textarea hamurPromptInputInput aria-label="Message"></textarea>
      </form>
      <div hamurInlineCompletionGhost></div>
    </div>
    <p>after</p>`,
  ),
  'phone-input': root(
    [Field, PhoneInput],
    `
    <div hamurFieldRoot name="phone">
      <label hamurFieldLabel>Phone</label>
      <div hamurPhoneInputRoot [metadata]="metadata" locale="en" defaultValue="+905321234567">
        <button hamurPhoneInputTrigger aria-label="Country">
          <span hamurPhoneInputFlag></span>
          <span hamurPhoneInputCallingCode></span>
          <span hamurPhoneInputIcon></span>
        </button>
        <input hamurPhoneInputInput />
        <ng-template hamurPhoneInputPortal>
          <div hamurPhoneInputPositioner>
            <div hamurPhoneInputPopup>
              <input hamurPhoneInputSearch aria-label="Search countries" />
              <div hamurPhoneInputEmpty>No country found</div>
              <div hamurPhoneInputList>
                <ng-template hamurPhoneInputCollection let-region>
                  <div hamurPhoneInputItem [value]="region">
                    <span hamurPhoneInputFlag></span>{{ region }}<span hamurPhoneInputCallingCode></span>
                  </div>
                </ng-template>
              </div>
            </div>
          </div>
        </ng-template>
      </div>
    </div>
    <div hamurPhoneInputRoot [metadata]="metadata" locale="en" defaultCountry="TR" name="tel" countryName="country">
      <button hamurPhoneInputTrigger aria-label="Country"><span hamurPhoneInputValue placeholder="Country"></span></button>
      <span hamurPhoneInputCallingCode></span>
      <input hamurPhoneInputInput aria-label="Phone" />
    </div>
    <p>after</p>`,
    { metadata: phoneMetadata },
  ),
  'image-compare': root(
    [ImageCompare],
    `
    <div hamurImageCompareRoot>
      <div hamurImageCompareBefore>Before</div>
      <div hamurImageCompareAfter>After</div>
      <div hamurImageCompareDivider></div>
      <div hamurImageCompareHandle aria-label="Comparison"></div>
    </div>
    <div hamurImageCompareRoot [defaultValue]="25" orientation="vertical" [step]="0.5">
      <div hamurImageCompareBefore>Before</div>
      <div hamurImageCompareAfter>After</div>
      <div hamurImageCompareHandle aria-label="Comparison"></div>
    </div>
    <p>after</p>`,
  ),
  'alphabet-index': root(
    [AlphabetIndex],
    `
    <div hamurAlphabetIndexRoot>
      <div hamurAlphabetIndexSection value="A">Ada</div>
      <div hamurAlphabetIndexSection value="C">Cem</div>
      <div hamurAlphabetIndexList>
        <button hamurAlphabetIndexItem value="A">A</button>
        <button hamurAlphabetIndexItem value="B" [disabled]="true">B</button>
        <button hamurAlphabetIndexItem value="C">C</button>
      </div>
      <div hamurAlphabetIndexBubble></div>
    </div>
    <p>after</p>`,
  ),
  citation: root(
    [Citation],
    `
    <ng-container
      hamurCitationRoot
      [sources]="[
        { id: 'alpha', title: 'Alpha report' },
        { id: 'beta', title: 'Beta survey' },
      ]"
      [references]="['alpha', ['alpha', 'beta'], 'beta']"
    >
      <button hamurCitationTrigger sources="alpha"></button>
      <button hamurCitationTrigger [sources]="['alpha', 'beta']"></button>
      <a hamurCitationNoteRef source="beta"></a>
      <ng-template hamurCitationPortal>
        <div hamurCitationPositioner [sideOffset]="8">
          <div hamurCitationPopup>
            <h2 hamurCitationTitle></h2>
            <div hamurCitationPage source="alpha">Alpha report</div>
            <a hamurCitationListLink></a>
          </div>
        </div>
      </ng-template>
      <ol hamurCitationList>
        <li hamurCitationListItem source="alpha">Alpha report <a hamurCitationBackLink></a></li>
        <li hamurCitationListItem source="beta">Beta survey <a hamurCitationBackLink></a></li>
      </ol>
    </ng-container>
    <p>after</p>`,
  ),
  'voice-recorder': root(
    [VoiceRecorder],
    `
    <div hamurVoiceRecorderRoot name="message">
      <button hamurVoiceRecorderTrigger>Record</button>
      <button hamurVoiceRecorderPause></button>
      <button hamurVoiceRecorderCancel></button>
      <span hamurVoiceRecorderTime></span>
      <svg hamurVoiceRecorderWaveform></svg>
      <audio hamurVoiceRecorderAudio></audio>
      <div hamurVoiceRecorderError></div>
      <div hamurVoiceRecorderStatus></div>
    </div>`,
  ),
  'search-highlight': root(
    [SearchHighlight, SearchField],
    `
    <div hamurSearchHighlightRoot defaultQuery="Saved">
      <div hamurSearchHighlightSearch>
        <input hamurSearchFieldInput aria-label="Find" />
      </div>
      <div hamurSearchHighlightCount></div>
      <button hamurSearchHighlightPrevious>Previous</button>
      <button hamurSearchHighlightNext>Next</button>
      <div hamurSearchHighlightContent>Saved addresses</div>
    </div>
    <p>after</p>`,
  ),
  'camera-capture': root(
    [CameraCapture],
    `
    <div hamurCameraCaptureRoot>
      <video hamurCameraCaptureVideo></video>
      <img hamurCameraCapturePreview />
      <div hamurCameraCaptureErrorMessage></div>
      <button hamurCameraCaptureStartTrigger>Start camera</button>
      <button hamurCameraCaptureCaptureTrigger>Take photo</button>
      <button hamurCameraCaptureRetakeTrigger>Retake</button>
      <button hamurCameraCaptureConfirmTrigger>Use photo</button>
      <button hamurCameraCaptureStopTrigger>Stop</button>
      <select hamurCameraCaptureDeviceSelect></select>
    </div>
    <p>after</p>`,
  ),
  'announcement-banner': root(
    [AnnouncementBanner],
    `
    <div hamurAnnouncementBannerRoot [items]="items">
      <div hamurAnnouncementBannerStatus></div>
      <section hamurAnnouncementBannerRegion>
        <div hamurAnnouncementBannerItem value="outage">
          Uploads are failing.
          <button hamurAnnouncementBannerClose>x</button>
        </div>
        <div hamurAnnouncementBannerItem value="release">
          Version 4 is out.
          <button hamurAnnouncementBannerClose>x</button>
        </div>
      </section>
    </div>
    <p>after</p>`,
    { items: [{ value: 'outage', priority: 1 }, { value: 'release' }] },
  ),
  'section-nav': root(
    [SectionNav],
    `
    <nav hamurSectionNavRoot aria-label="Repository">
      <ul hamurSectionNavList>
        <li hamurSectionNavItem><a hamurSectionNavLink href="/code" [active]="true">Code</a></li>
        <li hamurSectionNavItem><a hamurSectionNavLink href="/issues">Issues 12</a></li>
        <li hamurSectionNavIndicator [renderBeforeHydration]="true"></li>
      </ul>
    </nav>
    <p>after</p>`,
  ),
  'bottom-navigation': root(
    [BottomNavigation],
    `
    <nav hamurBottomNavigationRoot aria-label="Main">
      <ul hamurBottomNavigationList>
        <li hamurBottomNavigationItem>
          <a hamurBottomNavigationLink href="/home" [active]="true">
            <span hamurBottomNavigationIcon>H</span>
            <span hamurBottomNavigationLabel>Home</span>
          </a>
        </li>
        <li hamurBottomNavigationItem>
          <a hamurBottomNavigationLink href="/inbox">
            <span hamurBottomNavigationIcon>I</span>
            <span hamurBottomNavigationLabel>Inbox</span>
            <span hamurBottomNavigationBadge>3</span>
          </a>
        </li>
      </ul>
    </nav>
    <p>after</p>`,
  ),
  sticky: root(
    [Sticky],
    `
    <header hamurSticky><a href="/home">Home</a></header>
    <div hamurSticky side="bottom" [revealTarget]="target"><button type="button">Buy</button></div>
    <p>after</p>`,
    { target: () => document.body },
  ),
  'save-bar': root(
    [SaveBar],
    `
    <ng-container hamurSaveBarRoot>
      <div hamurSaveBarBar>
        Unsaved changes
        <button hamurSaveBarDiscard>Discard</button>
        <button hamurSaveBarSave>Save</button>
      </div>
      <div hamurSaveBarStatus></div>
    </ng-container>
    <p>after</p>`,
  ),
  'table-of-contents': root(
    [TableOfContents],
    `
    <nav hamurTableOfContentsRoot defaultValue="options">
      <ul hamurTableOfContentsList>
        <li hamurTableOfContentsItem>
          <a hamurTableOfContentsLink href="#install">Install</a>
          <ul hamurTableOfContentsList>
            <li hamurTableOfContentsItem><a hamurTableOfContentsLink href="#options">Options</a></li>
          </ul>
        </li>
        <li hamurTableOfContentsItem><a hamurTableOfContentsLink href="#usage">Usage</a></li>
      </ul>
    </nav>
    <p>after</p>`,
  ),
  header: root(
    [Header],
    `
    <header hamurHeader>
      <div hamurHeaderRow scrollPolicy="static">Free shipping</div>
      <div hamurHeaderRow><a href="/home">Shop</a></div>
      <div hamurHeaderRow scrollPolicy="hide">Departments</div>
    </header>
    <p>after</p>`,
  ),
  'drill-down-menu': root(
    [DrillDownMenu],
    `
    <nav hamurDrillDownMenuRoot aria-label="All departments" [defaultPath]="['men']">
      <div hamurDrillDownMenuViewport>
        <div hamurDrillDownMenuLevel id="departments">
          <ul hamurDrillDownMenuList>
            <li hamurDrillDownMenuItem><button hamurDrillDownMenuTrigger value="men">Men</button></li>
            <li hamurDrillDownMenuItem><a hamurDrillDownMenuLink href="#women">Women</a></li>
          </ul>
        </div>
        <div hamurDrillDownMenuLevel id="departments-men" value="men">
          <button hamurDrillDownMenuBack>All departments</button>
          <h2 hamurDrillDownMenuTitle>Men</h2>
          <ul hamurDrillDownMenuList>
            <li hamurDrillDownMenuItem><a hamurDrillDownMenuLink href="#men" [active]="true">All Men</a></li>
          </ul>
        </div>
      </div>
    </nav>
    <p>after</p>`,
  ),
  log: root(
    [Log],
    `
    <div hamurLogRoot>
      <div hamurLogViewport aria-label="Build output" [renderBeforeHydration]="true">
        <div hamurLogContent>
          <div hamurLogItem>Installing</div>
          <div hamurLogItem>Compiling</div>
          <div hamurLogItem [pending]="true">Testing</div>
        </div>
      </div>
      <button hamurLogJumpToEnd></button>
      <div hamurLogStatus></div>
    </div>
    <p>after</p>`,
  ),
  'wheel-picker': root(
    [WheelPicker],
    `
    <div hamurWheelPickerRoot aria-label="Time">
      <div hamurWheelPickerIndicator></div>
      <div hamurWheelPickerColumnLabel>Hour</div>
      <div hamurWheelPickerColumn name="hour" [items]="['07', '08', '09']" defaultValue="08">
        @for (item of ['07', '08', '09']; track item) {
          <div hamurWheelPickerItem [value]="item">{{ item }}</div>
        }
      </div>
    </div>
    <p>after</p>`,
  ),
  'message-thread': root(
    [MessageThread],
    `
    <div hamurMessageThreadRoot locale="en-US" timeZone="UTC">
      <div hamurMessageThreadViewport aria-label="Conversation" [renderBeforeHydration]="true">
        <div hamurMessageThreadContent>
          <h3 hamurMessageThreadDateSeparator [date]="1767605400000"></h3>
          <article hamurMessageThreadMessage messageId="a" [own]="true">
            <span hamurMessageThreadAuthor>Ada</span>
            <time hamurMessageThreadTime [date]="1767605400000"></time>
            <div hamurMessageThreadBody>Is the report ready?</div>
          </article>
          <div hamurMessageThreadUnreadMarker></div>
          <article hamurMessageThreadMessage messageId="b" [pending]="true">
            <span hamurMessageThreadAuthor>Grace</span>
            <time hamurMessageThreadTime [date]="1767605400000"></time>
            <div hamurMessageThreadBody>Sending</div>
            <div hamurMessageThreadBranches [defaultBranch]="1" [branchCount]="3">
              <button hamurMessageThreadBranchPrevious>&lt;</button>
              <span hamurMessageThreadBranchCount></span>
              <button hamurMessageThreadBranchNext>&gt;</button>
            </div>
          </article>
        </div>
      </div>
      <button hamurMessageThreadJumpToEnd></button>
      <div hamurMessageThreadStatus></div>
    </div>
    <p>after</p>`,
  ),
  'swipe-actions': root(
    [SwipeActions],
    `
    <div hamurSwipeActionsRoot>
      <div hamurSwipeActionsActions side="start">
        <button hamurSwipeActionsAction>Pin</button>
      </div>
      <div hamurSwipeActionsContent>
        Report.pdf
        <button hamurSwipeActionsTrigger aria-label="More actions for Report.pdf">More</button>
      </div>
      <div hamurSwipeActionsActions side="end">
        <button hamurSwipeActionsAction>Archive</button>
        <button hamurSwipeActionsAction [fullSwipe]="true">Delete</button>
      </div>
    </div>
    <p>after</p>`,
  ),
  'link-card': root(
    [LinkCardRoot, LinkCardLink],
    `
    <ul>
      <li hamurLinkCardRoot>
        <h3><a hamurLinkCardLink href="/post">Title</a></h3>
        <p>Text</p>
        <button type="button">Save</button>
      </li>
    </ul>
    <p>after</p>`,
  ),
  repeater: root(
    [Repeater],
    `
    <div hamurRepeaterRoot name="lines" [defaultValue]="fruits">
      <ul hamurRepeaterList #list="hamurRepeaterList">
        @for (row of list.rows(); track row.key) {
          <li hamurRepeaterItem [value]="row.item">
            <button hamurRepeaterHandle></button>
            <span>{{ row.item }}</span>
            <button hamurRepeaterMoveButton to="next">Down</button>
            <button hamurRepeaterRemove></button>
          </li>
        }
      </ul>
      <button hamurRepeaterAdd>Add line</button>
      <button hamurRepeaterUndo>Undo remove</button>
    </div>
    <p>after</p>`,
  ),
  'reasoning-disclosure': root(
    [ReasoningDisclosure],
    `
    <div hamurReasoningDisclosureRoot [defaultOpen]="true" [duration]="65000">
      <button hamurReasoningDisclosureTrigger>Thinking <span hamurReasoningDisclosureTime></span></button>
      <div hamurReasoningDisclosurePanel>
        <div hamurReasoningDisclosureViewport>The question asks for a list.</div>
      </div>
      <div hamurReasoningDisclosureStatus></div>
    </div>
    <p>after</p>`,
  ),
  stories: root(
    [Stories],
    `
    <div hamurStoriesRoot count="2" [defaultPlaying]="false" aria-label="Lisbon">
      <div hamurStoriesProgress>
        <div hamurStoriesProgressSegment index="0"></div>
        <div hamurStoriesProgressSegment index="1"></div>
      </div>
      <button hamurStoriesAutoplayControl></button>
      <button hamurStoriesMuteButton></button>
      <div hamurStoriesViewport>
        <div hamurStoriesItem index="0">Harbour</div>
        <div hamurStoriesItem index="1">Tram</div>
      </div>
      <button hamurStoriesPrevious></button>
      <button hamurStoriesNext></button>
    </div>
    <p>after</p>`,
  ),
  'list-detail': root(
    [ListDetail],
    `
    <div hamurListDetailRoot defaultValue="a">
      <div hamurListDetailList>
        <button hamurListDetailItem value="a">First</button>
        <button hamurListDetailItem value="b" [disabled]="true">Second</button>
      </div>
      <section hamurListDetailDetail aria-label="Message">
        <button hamurListDetailBack>Back</button>
        <h2 hamurListDetailTitle>Subject</h2>
      </section>
    </div>
    <p>after</p>`,
  ),
  'loading-overlay': root(
    [LoadingOverlay],
    `
    <div hamurLoadingOverlayRoot [loading]="true" [delay]="0">
      <div hamurLoadingOverlayContent>Saved addresses</div>
      <div hamurLoadingOverlayOverlay>Saving</div>
    </div>
    <p>after</p>`,
  ),
  'rolling-number': root(
    [RollingNumber],
    `<p><span hamurRollingNumber [value]="1234.5" locale="en-US" announce></span></p>`,
  ),
  'animated-image': root(
    [AnimatedImage],
    `
    <div hamurAnimatedImageRoot>
      <button hamurAnimatedImagePlayControl></button>
      <picture hamurAnimatedImagePicture>
        <source hamurAnimatedImageSource stillSrc="/cat.png" />
        <img hamurAnimatedImageImage alt="A cat" [src]="'/cat.gif'" stillSrc="/cat.png" />
      </picture>
    </div>
    <div hamurAnimatedImageRoot>
      <button hamurAnimatedImagePlayControl></button>
      <img hamurAnimatedImageImage alt="A cat" [src]="'/cat.gif'" />
      <canvas hamurAnimatedImageStill></canvas>
    </div>
    <p>after</p>`,
  ),
  'zoomable-view': root(
    [ZoomableView],
    `
    <div hamurZoomableViewRoot [defaultZoom]="2">
      <div hamurZoomableViewViewport><div hamurZoomableViewContent>Map of the valley</div></div>
      <button hamurZoomableViewZoomIn>+</button>
      <button hamurZoomableViewZoomOut>-</button>
      <button hamurZoomableViewReset>Fit</button>
      <button hamurZoomableViewPan direction="up">Up</button>
      <span hamurZoomableViewValue></span>
    </div>
    <p>after</p>`,
  ),
  'sortable-list': root(
    [SortableList],
    `
    <div hamurSortableListRoot name="fruits" [defaultValue]="fruits">
      <ol hamurSortableListList #list="hamurSortableListList" aria-label="Fruits">
        @for (fruit of list.items(); track fruit) {
          <li hamurSortableListItem [value]="fruit">
            <button hamurSortableListHandle><svg aria-hidden="true" width="10" height="10"></svg></button>
            <span>{{ fruit }}</span>
            <button hamurSortableListMoveButton to="previous">^</button>
            <button hamurSortableListMoveButton to="next">v</button>
          </li>
        }
      </ol>
    </div>
    <p>after</p>`,
    { fruits: ['Apples', 'Bananas', 'Cherries'] },
  ),
  'infinite-scroll': root(
    [InfiniteScroll],
    `
    <div hamurInfiniteScrollRoot [hasMore]="true" [itemCount]="posts.length" mode="manual">
      <div hamurInfiniteScrollFeed aria-label="Posts">
        @for (post of posts; track post; let index = $index) {
          <article hamurInfiniteScrollArticle [index]="index" [attr.aria-labelledby]="'title-' + post">
            <h3 [id]="'title-' + post">Post {{ post }}</h3>
          </article>
        }
      </div>
      <div hamurInfiniteScrollSentinel>
        <div hamurInfiniteScrollLoading>Loading</div>
        <div hamurInfiniteScrollError>Could not load</div>
        <div hamurInfiniteScrollEnd>No more</div>
        <button hamurInfiniteScrollTrigger>Load more</button>
      </div>
    </div>
    <p>after</p>`,
    { posts: [1, 2, 3] },
  ),
  'json-tree-view': root(
    [JsonTreeView],
    `
    <div hamurJsonTreeViewRoot [value]="value" aria-label="Person">
      <ng-template hamurJsonTreeViewItemTemplate let-node>
        <div hamurJsonTreeViewItem [node]="node">
          <div hamurJsonTreeViewItemContent>
            <span hamurJsonTreeViewItemToggle></span>
            <bdi hamurJsonTreeViewKey></bdi>: <bdi hamurJsonTreeViewValue></bdi>
            <span hamurJsonTreeViewCount></span>
          </div>
          <div hamurJsonTreeViewGroup></div>
        </div>
      </ng-template>
    </div>
    <p>after</p>`,
    { value: { name: 'Ada', tags: ['math', 'logic'] } },
  ),
  'scroll-area': root(
    [ScrollArea],
    `
    <div hamurScrollAreaRoot style="width: 100px; height: 100px">
      <div hamurScrollAreaViewport>
        <div hamurScrollAreaContent><div style="height: 400px">Tall</div></div>
      </div>
      <div hamurScrollAreaScrollbar orientation="vertical"><div hamurScrollAreaThumb></div></div>
      <div hamurScrollAreaScrollbar orientation="horizontal" [keepMounted]="true"><div hamurScrollAreaThumb></div></div>
      <div hamurScrollAreaCorner></div>
    </div>
    <p>after</p>`,
  ),
  select: root([Select], SELECT, FRUITS),
  'select (open)': root([Select], open(SELECT), FRUITS),
  separator: root(
    [Separator],
    `<div hamurSeparator></div><div hamurSeparator orientation="vertical"></div>`,
  ),
  slider: root(
    [Slider],
    `
    <div hamurSliderRoot [defaultValue]="30" name="volume">
      <div hamurSliderLabel>Volume</div>
      <output hamurSliderValue></output>
      <div hamurSliderControl>
        <div hamurSliderTrack><div hamurSliderIndicator></div><div hamurSliderThumb></div></div>
      </div>
    </div>
    <div hamurSliderRoot [defaultValue]="[20, 60]">
      <div hamurSliderControl>
        <div hamurSliderTrack>
          <div hamurSliderThumb [index]="0"></div><div hamurSliderThumb [index]="1"></div>
        </div>
      </div>
    </div>
    <p>after</p>`,
  ),
  // The server's pre-hydration script stays for the render that hydrates, as upstream's does.
  'slider (edge, labelled)': root(
    [Slider],
    `
    <div hamurSliderRoot thumbAlignment="edge" [defaultValue]="[20, 60]">
      <div hamurSliderLabel id="ignored">Range</div>
      <output hamurSliderValue aria-live="polite"></output>
      <div hamurSliderControl>
        <div hamurSliderTrack>
          <div hamurSliderIndicator></div>
          <div hamurSliderThumb [index]="0"></div><div hamurSliderThumb [index]="1"></div>
        </div>
      </div>
    </div>
    <p>after</p>`,
  ),
  splitter: root(
    [Splitter],
    `
    <div hamurSplitterRoot [defaultValue]="{ nav: 30, main: 70 }" style="width: 610px; height: 200px">
      <div hamurSplitterPanel value="nav" aria-label="Navigation" minSize="120px" [collapsible]="true"></div>
      <div hamurSplitterSeparator style="flex: 0 0 10px"></div>
      <div hamurSplitterPanel value="main" aria-label="Main">
        <div hamurSplitterRoot orientation="vertical" style="height: 200px">
          <div hamurSplitterPanel aria-label="Editor" defaultSize="120px"></div>
          <div hamurSplitterSeparator style="flex: 0 0 10px"></div>
          <div hamurSplitterPanel aria-label="Terminal" maxSize="10rem"></div>
        </div>
      </div>
    </div>
    <p>after</p>`,
  ),
  breadcrumb: root(
    [Breadcrumb],
    `
    <nav hamurBreadcrumbRoot>
      <ol hamurBreadcrumbList>
        <ng-template hamurBreadcrumbCollection [items]="levels" [maxItems]="4" [itemsAfterCollapse]="2" let-entry>
          @if (entry.type === 'ellipsis' ? entry.start !== 0 : !entry.first) {
            <li hamurBreadcrumbSeparator></li>
          }
          @if (entry.type === 'item') {
            <li hamurBreadcrumbItem>
              @if (entry.last) {
                <span hamurBreadcrumbPage>{{ entry.item.label }}</span>
              } @else {
                <a hamurBreadcrumbLink [href]="entry.item.href" [active]="entry.index === 5">{{ entry.item.label }}</a>
              }
            </li>
          } @else {
            <li hamurBreadcrumbItem>
              <button type="button" [attr.aria-label]="entry.label"><span hamurBreadcrumbEllipsis></span></button>
            </li>
          }
        </ng-template>
      </ol>
    </nav>
    <p>after</p>`,
    {
      levels: ['Home', 'Docs', 'Components', 'Navigation', 'Breadcrumb', 'API', 'Props'].map(
        (label, index) => ({ label, href: `/${index}` }),
      ),
    },
  ),
  'password-input': root(
    [PasswordInput, Field],
    `
    <div hamurFieldRoot name="password">
      <label hamurFieldLabel>Password</label>
      <div hamurPasswordInputRoot [defaultVisible]="true">
        <input hamurPasswordInputInput defaultValue="hunter2" />
        <button hamurPasswordInputToggle><span hamurPasswordInputIndicator></span></button>
      </div>
    </div>
    <div hamurPasswordInputRoot>
      <input hamurPasswordInputInput id="current-password" autocomplete="new-password" />
      <button hamurPasswordInputToggle aria-label="Reveal"></button>
    </div>
    <p>after</p>`,
  ),
  'search-field': root(
    [SearchField, Field],
    `
    <div hamurFieldRoot name="q">
      <label hamurFieldLabel>Search</label>
      <div hamurSearchFieldRoot defaultValue="cats">
        <span hamurSearchFieldIcon></span>
        <input hamurSearchFieldInput />
        <button hamurSearchFieldClear></button>
      </div>
    </div>
    <div hamurSearchFieldRoot>
      <input hamurSearchFieldInput type="search" id="site-search" />
      <button hamurSearchFieldClear></button>
    </div>
    <p>after</p>`,
  ),
  'image-cropper': root(
    [ImageCropper, Field],
    `
    <div hamurFieldRoot name="avatar">
      <label hamurFieldLabel>Avatar</label>
      <div hamurImageCropperRoot [defaultValue]="{ x: 10, y: 20, width: 300, height: 200 }">
        <div hamurImageCropperViewport style="width: 400px; height: 300px">
          <img hamurImageCropperImage src="/photo.png" alt="A photo" crossOrigin="anonymous" />
          <div hamurImageCropperArea>
            <div hamurImageCropperGrid></div>
            <div hamurImageCropperHandle position="top"></div>
            <div hamurImageCropperHandle position="bottom-right"></div>
          </div>
        </div>
        <div hamurImageCropperStatus></div>
      </div>
    </div>
    <div hamurImageCropperRoot fixedArea>
      <div hamurImageCropperViewport>
        <img hamurImageCropperImage alt="" />
      </div>
    </div>
    <p>after</p>`,
  ),
  'signature-pad': root(
    [SignaturePad, Field],
    `
    <div hamurFieldRoot name="signature">
      <label hamurFieldLabel>Signature</label>
      <div hamurSignaturePadRoot format="json" [defaultValue]="strokes">
        <div hamurSignaturePadControl>
          <div hamurSignaturePadGuide>Sign above</div>
          <svg hamurSignaturePadStrokes></svg>
        </div>
        <button hamurSignaturePadClear>Clear</button>
        <button hamurSignaturePadUndo>Undo</button>
        <button hamurSignaturePadRedo>Redo</button>
      </div>
    </div>
    <div hamurSignaturePadRoot name="drawn" readOnly [defaultValue]="strokes">
      <div hamurSignaturePadControl aria-label="Approval">
        <svg hamurSignaturePadStrokes></svg>
      </div>
    </div>
    <p>after</p>`,
    {
      strokes: [
        {
          pointerType: 'mouse',
          points: [
            { x: 20, y: 30, pressure: 0.5 },
            { x: 60, y: 40, pressure: 0.5 },
          ],
        },
      ],
    },
  ),
  'focus-trap': root(
    [FocusTrap],
    `
    <button>before</button>
    <div hamurFocusTrap [modal]="false">
      <input aria-label="Name" />
      @if (showSave) {
        <button>Save</button>
      }
      <button>Close</button>
    </div>
    <div hamurFocusTrap [defaultActive]="false" [modal]="false">
      <button>Inactive</button>
    </div>
    <p>after</p>`,
    { showSave: true },
  ),
  virtualizer: root(
    [Virtualizer, VirtualizerItem],
    `
    <div style="height: 120px; overflow: auto">
      <div hamurVirtualizer [items]="items" [itemHeight]="24" [initialItemCount]="5">
        <ng-template hamurVirtualizerItem let-item let-index="index">
          <div>{{ index }}: {{ item }}</div>
        </ng-template>
      </div>
    </div>`,
    { items: Array.from({ length: 100 }, (_, index) => `Item ${index + 1}`) },
  ),
  'virtualizer (in a listbox)': root(
    [Listbox, Virtualizer, VirtualizerItem],
    `
    <div hamurListboxRoot aria-label="Colors" [items]="items">
      <div hamurVirtualizer style="height: 120px; overflow: auto" [itemHeight]="24" [initialItemCount]="5">
        <ng-template hamurVirtualizerItem let-item>
          <div hamurListboxItem [value]="item" [label]="item">{{ item }}</div>
        </ng-template>
      </div>
    </div>`,
    { items: Array.from({ length: 100 }, (_, index) => `Item ${index + 1}`) },
  ),
  tour: root(
    [Tour],
    `
    <button id="tour-target">Search</button>
    <ng-container hamurTourRoot [steps]="steps" #tour="hamurTourRoot">
      <button hamurTourTrigger>Start tour</button>
      <ng-template hamurTourPortal>
        <div hamurTourBackdrop></div>
        <div hamurTourSpotlight></div>
        <div hamurTourPositioner>
          <div hamurTourPopup>
            <div hamurTourArrow></div>
            <h2 hamurTourTitle>{{ tour.step()?.id }}</h2>
            <p hamurTourDescription>The search field.</p>
            <span hamurTourProgress></span>
            <button hamurTourPrevious></button>
            <button hamurTourNext></button>
            <button hamurTourSkip></button>
            <button hamurTourClose></button>
          </div>
        </div>
      </ng-template>
    </ng-container>
    <ng-container hamurTourRoot [steps]="steps" [defaultOpen]="true">
      <ng-template hamurTourPortal>
        <div hamurTourPositioner><div hamurTourPopup><span hamurTourProgress></span></div></div>
      </ng-template>
    </ng-container>
    <p>after</p>`,
    { steps: [{ id: 'search', target: '#tour-target' }] },
  ),
  switch: root(
    [Switch],
    `
    <label>
      <span hamurSwitchRoot [defaultChecked]="true"><span hamurSwitchThumb></span></span>
      Airplane mode
    </label>
    <span hamurSwitchRoot name="wifi" uncheckedValue="off"><span hamurSwitchThumb></span></span>
    <p>after</p>`,
  ),
  'tabs (before hydration)': root(
    [Tabs],
    `
    <div hamurTabsRoot defaultValue="a">
      <div hamurTabsList>
        <button hamurTabsTab value="a">A</button>
        <button hamurTabsTab value="b">B</button>
        <span hamurTabsIndicator [renderBeforeHydration]="true"></span>
      </div>
    </div>
    <p>after</p>`,
  ),
  tabs: root(
    [Tabs],
    `
    <div hamurTabsRoot defaultValue="a">
      <div hamurTabsList>
        <button hamurTabsTab value="a">A</button>
        <button hamurTabsTab value="b">B</button>
        <span hamurTabsIndicator></span>
      </div>
      <div hamurTabsPanel value="a">Panel A</div>
      <div hamurTabsPanel value="b">Panel B</div>
    </div>
    <p>after</p>`,
  ),
  toast: root([Toast], TOAST),
  toggle: root(
    [Toggle],
    `<button hamurToggle>Bold</button><button hamurToggle [defaultPressed]="true">Italic</button>`,
  ),
  'toggle-group': root(
    [ToggleGroup, Toggle],
    `
    <div hamurToggleGroup [defaultValue]="['left']">
      <button hamurToggle value="left">Left</button>
      <button hamurToggle value="right">Right</button>
    </div>
    <p>after</p>`,
  ),
  toolbar: root(
    [Toolbar],
    `
    <div hamurToolbarRoot>
      <div hamurToolbarGroup>
        <button hamurToolbarButton>Bold</button>
        <a hamurToolbarLink href="#x">Link</a>
      </div>
      <div hamurToolbarSeparator></div>
      <input hamurToolbarInput />
    </div>
    <p>after</p>`,
  ),
  tooltip: root([Tooltip], TOOLTIP),
  'truncated-text': root([TruncatedText], TRUNCATED_TEXT),
  'truncated-text (open)': root([TruncatedText], open(TRUNCATED_TEXT)),
  'tooltip (open)': root([Tooltip], open(TOOLTIP)),
  'tooltip (detached trigger, open)': detached([Tooltip], 'hamurTooltip', createTooltipHandle),
}
