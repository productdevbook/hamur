import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { registry } from '../../registry.ts'
import { compareNames, exportedNames, fixtureSource, loadFixture } from '../names.ts'
import { angularUiItems } from './app.ts'

// docs/design/10-ui.md, Compatibility: the Angular directives export shadcn's names, the same as
// the React item's; the selectors carry the `ui` prefix (BN-331, question 4).
const UI = join(import.meta.dirname, '../..')
const read = (path: string) => readFileSync(join(UI, path), 'utf8')

// Base UI components without a base-vega item take Base UI's ID as slug (BN-331, question 10);
// `test/react/names.test.ts` checks the React names of those against the Base UI parts.
const hamurUiOnly = [
  'checkbox-group',
  'segment-group',
  'number-field',
  'meter',
  'toolbar',
  'rating',
  'rating-display',
  'file-upload',
  'color-picker',
  'color-swatch',
  'color-swatch-picker',
  'tree',
  'tree-select',
  'grid-list',
  'range-calendar',
  'date-picker',
  'date-range-picker',
  'time-picker',
  'time-range-picker',
  'month-calendar',
  'month-range-calendar',
  'year-calendar',
  'year-range-calendar',
  'month-picker',
  'month-range-picker',
  'year-picker',
  'year-range-picker',
  'week-calendar',
  'week-picker',
  'treegrid',
  'json-tree-view',
  'calendar-heatmap',
  'sortable-list',
  'date-field',
  'time-field',
  'date-time-field',
  'month-field',
  'year-field',
  'listbox',
  'transfer-list',
  'stepper',
  'password-input',
  'masked-input',
  'currency-input',
  'textarea-autosize',
  'tags-input',
  'tag-group',
  'tour',
  'editable',
  'search-field',
  'cascader',
  'image-cropper',
  'signature-pad',
  'focus-trap',
  'meter-group',
  'progress-group',
  'angle-slider',
  'clipboard',
  'qr-code',
  'timer',
  'floating-panel',
  'marquee',
  'media-player',
  'scheduler',
  'lightbox',
  'image-compare',
  'agent-avatar',
  'emoji-picker',
  'phone-input',
  'mention-input',
  'popconfirm',
  'skip-nav-link',
  'overflow-list',
  'animated-image',
  'camera-capture',
  'citation',
  'inline-completion',
  'log',
  'message-thread',
  'reasoning-disclosure',
  'stories',
  'voice-recorder',
  'zoomable-view',
  'infinite-scroll',
  'autocomplete',
  'spotlight',
  'prompt-input',
]

// Items shadcn has no registry item for, only a guide (10 · As built, BN-325): no fixture to match,
// so their names are checked against the React file alone, as in test/react/names.test.ts.
const noFixture = ['data-table']

// shadcn names an item has no counterpart for (10 · As built, BN-324), as in
// test/react/names.test.ts: base-vega's `form` has no files, so its fixture is new-york-v4's,
// whose `useFormField` reads react-hook-form's state.
const dropped: Record<string, string[]> = { form: ['useFormField'] }

// Angular reads the hidden Items from the Root's `hiddenItems()`, so it has no hidden-items directive.
const hamurUiDropped: Record<string, string[]> = { 'overflow-list': ['OverflowListHiddenItems'] }

// Angular alone needs these: the row's `ng-template`, the scroll box a directive cannot wrap around its
// own host, and the list of parts for `imports`.
const angularOnly: Record<string, string[]> = {
  'animated-image': ['AnimatedImagePicture', 'AnimatedImageSource'],
  'data-table': ['DataTableContainer', 'DataTableParts'],
  'json-tree-view': ['JsonTreeViewItemTemplate'],
}
const shared = (name: string, parts: string[]) =>
  parts.filter((part) => !angularOnly[name]?.includes(part))

// Names an item adds to base-vega's: the autoplay control WCAG 2.2.2 asks for (carousel decision 15).
const added: Record<string, string[]> = {
  carousel: ['CarouselAutoplayControl'],
  // The headless Sidebar's navigation landmark, group disclosure and submenu.
  sidebar: ['SidebarGroupTrigger', 'SidebarNav', 'SidebarSubmenu', 'SidebarSubmenuTrigger'],
  calendar: [
    'CalendarContent',
    'CalendarMonth',
    'CalendarMonthGrid',
    'CalendarViewTrigger',
    'CalendarYear',
    'CalendarYearGrid',
  ],
}

const files = (name: string) => ({
  name,
  angular: `angular/${name}/${name}.ts`,
  react: `react/${name}.tsx`,
})

/**
 * The parts a file declares as a tuple of classes (`const SidebarMenuButton = [A, B] as const`),
 * by name, with the names of their members. A consumer's `ngc` writes an import of each member
 * its template matches, so a file exports the members too (NG3004 otherwise); they are not
 * shadcn names.
 */
function tupleParts(source: string): Map<string, string[]> {
  const parts = new Map<string, string[]>()
  const file = ts.createSourceFile('item.ts', source, ts.ScriptTarget.Latest, true)
  for (const statement of file.statements) {
    if (!ts.isVariableStatement(statement)) continue
    for (const declaration of statement.declarationList.declarations) {
      let value = declaration.initializer
      while (value && (ts.isAsExpression(value) || ts.isSatisfiesExpression(value))) {
        value = value.expression
      }
      if (!value || !ts.isArrayLiteralExpression(value) || !ts.isIdentifier(declaration.name)) {
        continue
      }
      const members = value.elements.filter(ts.isIdentifier).map((element) => element.text)
      const classes = new Set(
        file.statements.filter(ts.isClassDeclaration).map((node) => node.name?.text),
      )
      if (members.length > 0 && members.every((member) => classes.has(member))) {
        parts.set(declaration.name.text, members)
      }
    }
  }
  return parts
}

/** The file's exported names but the members of its tuple parts. */
function partNames(source: string) {
  const members = new Set([...tupleParts(source).values()].flat())
  return exportedNames(source).filter((name) => !members.has(name))
}

describe('Angular names', () => {
  it('covers every React registry:ui item', () => {
    expect(angularUiItems()).toEqual(
      registry
        .filter((entry) => entry.type === 'registry:ui' && entry.ready.includes('react'))
        .map((entry) => entry.name),
    )
  })

  it.each(
    angularUiItems()
      .filter((name) => !hamurUiOnly.includes(name) && !noFixture.includes(name))
      .map(files),
  )(
    'angular/$name exports the names of shadcn base-vega and the React item',
    ({ name, angular, react }) => {
      const ours = partNames(read(angular))
      expect(compareNames(ours, exportedNames(fixtureSource(loadFixture(name))))).toEqual({
        missing: dropped[name] ?? [],
        extra: added[name] ?? [],
      })
      expect(ours).toEqual(exportedNames(read(react)))
    },
  )

  it.each(hamurUiOnly.map(files))(
    'angular/$name exports the names of the React item, one per Base UI part',
    ({ name, angular, react }) => {
      expect(angularUiItems()).toContain(name)
      expect(shared(name, partNames(read(angular)))).toEqual(
        exportedNames(read(react)).filter((part) => !hamurUiDropped[name]?.includes(part)),
      )
    },
  )

  it.each(noFixture.map(files))(
    'angular/$name exports the names of the React item, which has no base-vega fixture',
    ({ name, angular, react }) => {
      expect(angularUiItems()).toContain(name)
      expect(shared(name, exportedNames(read(angular)))).toEqual(exportedNames(read(react)))
    },
  )

  it('reads the tuple part of angular/sidebar, SidebarMenuButton with and without tooltip', () => {
    expect([...tupleParts(read('angular/sidebar/sidebar.ts'))]).toEqual([
      ['Sidebar', ['SidebarPanel', 'SidebarPlain']],
      ['SidebarMenuButton', ['SidebarMenuButtonElement', 'SidebarMenuButtonWithTooltip']],
    ])
  })

  it.each(angularUiItems().map(files))(
    'angular/$name exports the members of each tuple part, which a consumer imports (NG3004)',
    ({ angular }) => {
      const source = read(angular)
      const exported = exportedNames(source)
      for (const [part, members] of tupleParts(source)) {
        if (!exported.includes(part)) continue
        expect({ part, unexported: members.filter((name) => !exported.includes(name)) }).toEqual({
          part,
          unexported: [],
        })
      }
    },
  )

  it.each([
    { file: 'angular/button/button.ts', selectors: ['[uiButton]'] },
    {
      file: 'angular/dialog/dialog.ts',
      selectors: [
        '[uiDialog]',
        '[uiDialogTrigger]',
        'ng-template[uiDialogPortal]',
        '[uiDialogClose]',
        '[uiDialogOverlay]',
        '[uiDialogContent]',
        '[uiDialogHeader]',
        '[uiDialogFooter]',
        '[uiDialogTitle]',
        '[uiDialogDescription]',
      ],
    },
    {
      file: 'angular/card/card.ts',
      selectors: [
        '[uiCard]',
        '[uiCardHeader]',
        '[uiCardTitle]',
        '[uiCardDescription]',
        '[uiCardAction]',
        '[uiCardContent]',
        '[uiCardFooter]',
      ],
    },
    { file: 'angular/badge/badge.ts', selectors: ['[uiBadge]'] },
    {
      file: 'angular/alert/alert.ts',
      selectors: ['[uiAlert]', '[uiAlertTitle]', '[uiAlertDescription]', '[uiAlertAction]'],
    },
    { file: 'angular/skeleton/skeleton.ts', selectors: ['[uiSkeleton]'] },
    {
      file: 'angular/table/table.ts',
      selectors: [
        '[uiTable]',
        '[uiTableHeader]',
        '[uiTableBody]',
        '[uiTableFooter]',
        '[uiTableRow]',
        '[uiTableHead]',
        '[uiTableCell]',
        '[uiTableCaption]',
      ],
    },
    {
      file: 'angular/breadcrumb/breadcrumb.ts',
      selectors: [
        '[uiBreadcrumb]',
        '[uiBreadcrumbList]',
        '[uiBreadcrumbItem]',
        '[uiBreadcrumbLink]',
        '[uiBreadcrumbPage]',
        '[uiBreadcrumbSeparator]',
        '[uiBreadcrumbEllipsis]',
      ],
    },
    {
      file: 'angular/pagination/pagination.ts',
      selectors: [
        '[uiPagination]',
        '[uiPaginationContent]',
        '[uiPaginationItem]',
        '[uiPaginationLink]',
        '[uiPaginationPrevious]',
        '[uiPaginationNext]',
        '[uiPaginationEllipsis]',
      ],
    },
    { file: 'angular/kbd/kbd.ts', selectors: ['[uiKbd]', '[uiKbdGroup]'] },
    { file: 'angular/spinner/spinner.ts', selectors: ['svg[uiSpinner]'] },
    {
      file: 'angular/empty/empty.ts',
      selectors: [
        '[uiEmpty]',
        '[uiEmptyHeader]',
        '[uiEmptyMedia]',
        '[uiEmptyTitle]',
        '[uiEmptyDescription]',
        '[uiEmptyContent]',
      ],
    },
    {
      file: 'angular/item/item.ts',
      selectors: [
        '[uiItemGroup]',
        '[uiItemSeparator]',
        '[uiItem]',
        '[uiItemMedia]',
        '[uiItemContent]',
        '[uiItemTitle]',
        '[uiItemDescription]',
        '[uiItemActions]',
        '[uiItemHeader]',
        '[uiItemFooter]',
      ],
    },
    {
      file: 'angular/button-group/button-group.ts',
      selectors: ['[uiButtonGroup]', '[uiButtonGroupText]', '[uiButtonGroupSeparator]'],
    },
    {
      file: 'angular/input-group/input-group.ts',
      selectors: [
        '[uiInputGroup]',
        '[uiInputGroupAddon]',
        '[uiInputGroupButton]',
        '[uiInputGroupText]',
        '[uiInputGroupInput]',
        '[uiInputGroupTextarea]',
      ],
    },
    { file: 'angular/aspect-ratio/aspect-ratio.ts', selectors: ['[uiAspectRatio]'] },
    { file: 'angular/separator/separator.ts', selectors: ['[uiSeparator]'] },
    { file: 'angular/input/input.ts', selectors: ['[uiInput]'] },
    { file: 'angular/textarea/textarea.ts', selectors: ['[uiTextarea]'] },
    { file: 'angular/label/label.ts', selectors: ['[uiLabel]'] },
    { file: 'angular/checkbox/checkbox.ts', selectors: ['[uiCheckbox]'] },
    { file: 'angular/checkbox-group/checkbox-group.ts', selectors: ['[uiCheckboxGroup]'] },
    {
      file: 'angular/radio-group/radio-group.ts',
      selectors: ['[uiRadioGroup]', '[uiRadioGroupItem]'],
    },
    { file: 'angular/switch/switch.ts', selectors: ['[uiSwitch]'] },
    { file: 'angular/slider/slider.ts', selectors: ['[uiSlider]'] },
    { file: 'angular/toggle/toggle.ts', selectors: ['[uiToggle]'] },
    {
      file: 'angular/toggle-group/toggle-group.ts',
      selectors: ['[uiToggleGroup]', '[uiToggleGroupItem]'],
    },
    {
      file: 'angular/select/select.ts',
      selectors: [
        '[uiSelect]',
        '[uiSelectGroup]',
        '[uiSelectValue]',
        '[uiSelectTrigger]',
        '[uiSelectScrollUpButton]',
        '[uiSelectScrollDownButton]',
        '[uiSelectContent]',
        '[uiSelectLabel]',
        '[uiSelectItem]',
        '[uiSelectSeparator]',
      ],
    },
    {
      file: 'angular/native-select/native-select.ts',
      selectors: ['[uiNativeSelect]', '[uiNativeSelectOption]', '[uiNativeSelectOptGroup]'],
    },
    {
      file: 'angular/combobox/combobox.ts',
      selectors: [
        '[uiCombobox]',
        '[uiComboboxValue]',
        '[uiComboboxTrigger]',
        '[uiComboboxInput]',
        '[uiComboboxContent]',
        '[uiComboboxList]',
        '[uiComboboxItem]',
        '[uiComboboxGroup]',
        '[uiComboboxLabel]',
        'ng-template[uiComboboxCollection]',
        '[uiComboboxEmpty]',
        '[uiComboboxSeparator]',
        '[uiComboboxChips]',
        '[uiComboboxChip]',
        '[uiComboboxChipsInput]',
      ],
    },
    {
      file: 'angular/field/field.ts',
      selectors: [
        '[uiFieldSet]',
        '[uiFieldLegend]',
        '[uiFieldGroup]',
        '[uiField]',
        '[uiFieldContent]',
        '[uiFieldLabel]',
        '[uiFieldTitle]',
        '[uiFieldDescription]',
        '[uiFieldSeparator]',
        '[uiFieldError]',
      ],
    },
    {
      file: 'angular/number-field/number-field.ts',
      selectors: [
        '[uiNumberField]',
        '[uiNumberFieldScrubArea]',
        '[uiNumberFieldScrubAreaCursor]',
        '[uiNumberFieldGroup]',
        '[uiNumberFieldInput]',
        '[uiNumberFieldDecrement]',
        '[uiNumberFieldIncrement]',
      ],
    },
    {
      file: 'angular/alert-dialog/alert-dialog.ts',
      selectors: [
        '[uiAlertDialog]',
        '[uiAlertDialogTrigger]',
        'ng-template[uiAlertDialogPortal]',
        '[uiAlertDialogOverlay]',
        '[uiAlertDialogContent]',
        '[uiAlertDialogHeader]',
        '[uiAlertDialogFooter]',
        '[uiAlertDialogMedia]',
        '[uiAlertDialogTitle]',
        '[uiAlertDialogDescription]',
        '[uiAlertDialogAction]',
        '[uiAlertDialogCancel]',
      ],
    },
    {
      file: 'angular/sheet/sheet.ts',
      selectors: [
        '[uiSheet]',
        '[uiSheetTrigger]',
        '[uiSheetClose]',
        '[uiSheetContent]',
        '[uiSheetHeader]',
        '[uiSheetFooter]',
        '[uiSheetTitle]',
        '[uiSheetDescription]',
      ],
    },
    {
      file: 'angular/popover/popover.ts',
      selectors: [
        '[uiPopover]',
        '[uiPopoverTrigger]',
        '[uiPopoverContent]',
        '[uiPopoverHeader]',
        '[uiPopoverTitle]',
        '[uiPopoverDescription]',
      ],
    },
    {
      file: 'angular/tooltip/tooltip.ts',
      selectors: ['[uiTooltipProvider]', '[uiTooltip]', '[uiTooltipTrigger]', '[uiTooltipContent]'],
    },
    {
      file: 'angular/hover-card/hover-card.ts',
      selectors: ['[uiHoverCard]', '[uiHoverCardTrigger]', '[uiHoverCardContent]'],
    },
    {
      file: 'angular/dropdown-menu/dropdown-menu.ts',
      selectors: [
        '[uiDropdownMenu]',
        'ng-template[uiDropdownMenuPortal]',
        '[uiDropdownMenuTrigger]',
        '[uiDropdownMenuContent]',
        '[uiDropdownMenuGroup]',
        '[uiDropdownMenuLabel]',
        '[uiDropdownMenuItem]',
        '[uiDropdownMenuSub]',
        '[uiDropdownMenuSubTrigger]',
        '[uiDropdownMenuSubContent]',
        '[uiDropdownMenuCheckboxItem]',
        '[uiDropdownMenuRadioGroup]',
        '[uiDropdownMenuRadioItem]',
        '[uiDropdownMenuSeparator]',
        '[uiDropdownMenuShortcut]',
      ],
    },
    {
      file: 'angular/context-menu/context-menu.ts',
      selectors: [
        '[uiContextMenu]',
        'ng-template[uiContextMenuPortal]',
        '[uiContextMenuTrigger]',
        '[uiContextMenuContent]',
        '[uiContextMenuGroup]',
        '[uiContextMenuLabel]',
        '[uiContextMenuItem]',
        '[uiContextMenuSub]',
        '[uiContextMenuSubTrigger]',
        '[uiContextMenuSubContent]',
        '[uiContextMenuCheckboxItem]',
        '[uiContextMenuRadioGroup]',
        '[uiContextMenuRadioItem]',
        '[uiContextMenuSeparator]',
        '[uiContextMenuShortcut]',
      ],
    },
    {
      file: 'angular/menubar/menubar.ts',
      selectors: [
        '[uiMenubar]',
        '[uiMenubarMenu]',
        '[uiMenubarGroup]',
        'ng-template[uiMenubarPortal]',
        '[uiMenubarTrigger]',
        '[uiMenubarContent]',
        '[uiMenubarItem]',
        '[uiMenubarCheckboxItem]',
        '[uiMenubarRadioGroup]',
        '[uiMenubarRadioItem]',
        '[uiMenubarLabel]',
        '[uiMenubarSeparator]',
        '[uiMenubarShortcut]',
        '[uiMenubarSub]',
        '[uiMenubarSubTrigger]',
        '[uiMenubarSubContent]',
      ],
    },
    {
      file: 'angular/navigation-menu/navigation-menu.ts',
      selectors: [
        '[uiNavigationMenuPositioner]',
        '[uiNavigationMenu]',
        '[uiNavigationMenuList]',
        '[uiNavigationMenuItem]',
        '[uiNavigationMenuTrigger]',
        '[uiNavigationMenuContent]',
        '[uiNavigationMenuLink]',
        '[uiNavigationMenuIndicator]',
      ],
    },
    {
      file: 'angular/accordion/accordion.ts',
      selectors: [
        '[uiAccordion]',
        '[uiAccordionItem]',
        '[uiAccordionTrigger]',
        '[uiAccordionContent]',
      ],
    },
    {
      file: 'angular/collapsible/collapsible.ts',
      selectors: ['[uiCollapsible]', '[uiCollapsibleTrigger]', '[uiCollapsibleContent]'],
    },
    {
      file: 'angular/tabs/tabs.ts',
      selectors: ['[uiTabs]', '[uiTabsList]', '[uiTabsTrigger]', '[uiTabsContent]'],
    },
    {
      file: 'angular/avatar/avatar.ts',
      selectors: [
        '[uiAvatar]',
        '[uiAvatarImage]',
        '[uiAvatarFallback]',
        '[uiAvatarBadge]',
        '[uiAvatarGroup]',
        '[uiAvatarGroupCount]',
      ],
    },
    {
      file: 'angular/progress/progress.ts',
      selectors: [
        '[uiProgressTrack]',
        '[uiProgressIndicator]',
        '[uiProgress]',
        '[uiProgressLabel]',
        '[uiProgressValue]',
      ],
    },
    {
      file: 'angular/meter/meter.ts',
      selectors: [
        '[uiMeterTrack]',
        '[uiMeterIndicator]',
        '[uiMeter]',
        '[uiMeterLabel]',
        '[uiMeterValue]',
      ],
    },
    { file: 'angular/scroll-area/scroll-area.ts', selectors: ['[uiScrollBar]', '[uiScrollArea]'] },
    {
      file: 'angular/toolbar/toolbar.ts',
      selectors: [
        '[uiToolbar]',
        '[uiToolbarGroup]',
        '[uiToolbarButton]',
        '[uiToolbarLink]',
        '[uiToolbarInput]',
        '[uiToolbarSeparator]',
      ],
    },
    {
      file: 'angular/rating/rating.ts',
      selectors: ['[uiRating]', '[uiRatingItem]', '[uiRatingClear]', '[uiRatingValue]'],
    },
    {
      file: 'angular/rating-display/rating-display.ts',
      selectors: ['[uiRatingDisplay]', '[uiRatingDisplayItem]'],
    },
    {
      file: 'angular/attachment/attachment.ts',
      selectors: [
        '[uiAttachment]',
        '[uiAttachmentMedia]',
        '[uiAttachmentContent]',
        '[uiAttachmentTitle]',
        '[uiAttachmentDescription]',
        '[uiAttachmentActions]',
        '[uiAttachmentAction]',
        '[uiAttachmentTrigger]',
        '[uiAttachmentGroup]',
      ],
    },
    {
      file: 'angular/file-upload/file-upload.ts',
      selectors: [
        '[uiFileUpload]',
        '[uiFileUploadDropzone]',
        '[uiFileUploadTrigger]',
        '[uiFileUploadList]',
        '[uiFileUploadItem]',
        '[uiFileUploadItemPreview]',
        '[uiFileUploadItemName]',
        '[uiFileUploadItemSize]',
        '[uiFileUploadItemError]',
        '[uiFileUploadItemRemove]',
        '[uiFileUploadClear]',
      ],
    },
    {
      file: 'angular/color-picker/color-picker.ts',
      selectors: [
        '[uiColorPicker]',
        '[uiColorPickerTrigger]',
        'ng-template[uiColorPickerPortal]',
        '[uiColorPickerPositioner]',
        '[uiColorPickerPopup]',
        '[uiColorPickerClose]',
        '[uiColorPickerArea]',
        '[uiColorPickerAreaThumb]',
        '[uiColorPickerChannelSlider]',
        '[uiColorPickerChannelSliderThumb]',
        '[uiColorPickerWheel]',
        '[uiColorPickerWheelThumb]',
        '[uiColorPickerInput]',
        '[uiColorPickerChannelInput]',
        '[uiColorPickerSwatch]',
        '[uiColorPickerValue]',
        '[uiColorPickerEyeDropper]',
      ],
    },
    { file: 'angular/color-swatch/color-swatch.ts', selectors: ['[uiColorSwatch]'] },
    {
      file: 'angular/color-swatch-picker/color-swatch-picker.ts',
      selectors: ['[uiColorSwatchPicker]', '[uiColorSwatchPickerItem]'],
    },
    {
      file: 'angular/tree/tree.ts',
      selectors: [
        '[uiTree]',
        '[uiTreeItem]',
        '[uiTreeItemContent]',
        '[uiTreeItemToggle]',
        '[uiTreeItemIndicator]',
        '[uiTreeItemText]',
        '[uiTreeGroup]',
        '[uiTreeEmpty]',
      ],
    },
    {
      file: 'angular/tree-select/tree-select.ts',
      selectors: [
        '[uiTreeSelect]',
        '[uiTreeSelectIcon]',
        '[uiTreeSelectTrigger]',
        '[uiTreeSelectValue]',
        '[uiTreeSelectClear]',
        'ng-template[uiTreeSelectPortal]',
        '[uiTreeSelectBackdrop]',
        '[uiTreeSelectPositioner]',
        '[uiTreeSelectPopup]',
        '[uiTreeSelectArrow]',
        '[uiTreeSelectInput]',
        '[uiTreeSelectTree]',
        '[uiTreeSelectItem]',
        '[uiTreeSelectItemContent]',
        '[uiTreeSelectItemToggle]',
        '[uiTreeSelectItemIndicator]',
        '[uiTreeSelectItemText]',
        '[uiTreeSelectGroup]',
        '[uiTreeSelectEmpty]',
        '[uiTreeSelectStatus]',
      ],
    },
    {
      file: 'angular/grid-list/grid-list.ts',
      selectors: [
        '[uiGridList]',
        '[uiGridListItem]',
        '[uiGridListItemContent]',
        '[uiGridListItemText]',
        '[uiGridListItemDescription]',
        '[uiGridListItemIndicator]',
        '[uiGridListItemHandle]',
        '[uiGridListGroup]',
        '[uiGridListGroupLabel]',
        '[uiGridListEmpty]',
      ],
    },
    {
      file: 'angular/calendar/calendar.ts',
      selectors: [
        '[uiCalendarDayButton]',
        '[uiCalendarMonth]',
        '[uiCalendarYear]',
        '[uiCalendarMonthGrid]',
        '[uiCalendarYearGrid]',
        '[uiCalendarViewTrigger]',
        '[uiCalendarContent]',
        '[uiCalendar]',
      ],
    },
    { file: 'angular/range-calendar/range-calendar.ts', selectors: ['[uiRangeCalendar]'] },
    {
      file: 'angular/date-picker/date-picker.ts',
      selectors: [
        '[uiDatePicker]',
        '[uiDatePickerControl]',
        '[uiDatePickerSegment]',
        '[uiDatePickerInput]',
        '[uiDatePickerClear]',
        '[uiDatePickerTrigger]',
        'ng-template[uiDatePickerPortal]',
        '[uiDatePickerPositioner]',
        '[uiDatePickerPopup]',
        '[uiDatePickerCalendar]',
        '[uiDatePickerPreset]',
        '[uiDatePickerClose]',
      ],
    },
    {
      file: 'angular/week-calendar/week-calendar.ts',
      selectors: [
        '[uiWeekCalendarPrevButton]',
        '[uiWeekCalendarNextButton]',
        '[uiWeekCalendarHeading]',
        '[uiWeekCalendarGrid]',
        '[uiWeekCalendarGridHeader]',
        '[uiWeekCalendarGridBody]',
        '[uiWeekCalendarGridRow]',
        '[uiWeekCalendarWeekNumberHeaderCell]',
        '[uiWeekCalendarHeaderCell]',
        '[uiWeekCalendarRow]',
        '[uiWeekCalendarWeekNumber]',
        '[uiWeekCalendarCell]',
        '[uiWeekCalendarDay]',
        '[uiWeekCalendarContent]',
        '[uiWeekCalendar]',
      ],
    },
    {
      file: 'angular/week-picker/week-picker.ts',
      selectors: [
        '[uiWeekPicker]',
        '[uiWeekPickerValue]',
        '[uiWeekPickerTrigger]',
        'ng-template[uiWeekPickerPortal]',
        '[uiWeekPickerPositioner]',
        '[uiWeekPickerPopup]',
        '[uiWeekPickerCalendar]',
        '[uiWeekPickerClose]',
      ],
    },
    {
      file: 'angular/date-range-picker/date-range-picker.ts',
      selectors: [
        '[uiDateRangePicker]',
        '[uiDateRangePickerControl]',
        '[uiDateRangePickerSegment]',
        '[uiDateRangePickerInput]',
        '[uiDateRangePickerSeparator]',
        '[uiDateRangePickerClear]',
        '[uiDateRangePickerTrigger]',
        'ng-template[uiDateRangePickerPortal]',
        '[uiDateRangePickerPositioner]',
        '[uiDateRangePickerPopup]',
        '[uiDateRangePickerCalendar]',
        '[uiDateRangePickerPreset]',
        '[uiDateRangePickerClose]',
      ],
    },
    {
      file: 'angular/time-picker/time-picker.ts',
      selectors: [
        '[uiTimePicker]',
        '[uiTimePickerControl]',
        '[uiTimePickerSegment]',
        '[uiTimePickerInput]',
        '[uiTimePickerClear]',
        '[uiTimePickerTrigger]',
        'ng-template[uiTimePickerPortal]',
        '[uiTimePickerPositioner]',
        '[uiTimePickerPopup]',
        '[uiTimePickerOption]',
        '[uiTimePickerList]',
        '[uiTimePickerColumns]',
        '[uiTimePickerColumn]',
        '[uiTimePickerColumnLabel]',
        '[uiTimePickerPreset]',
        '[uiTimePickerClose]',
      ],
    },
    {
      file: 'angular/time-range-picker/time-range-picker.ts',
      selectors: [
        '[uiTimeRangePicker]',
        '[uiTimeRangePickerControl]',
        '[uiTimeRangePickerSegment]',
        '[uiTimeRangePickerInput]',
        '[uiTimeRangePickerSeparator]',
        '[uiTimeRangePickerClear]',
        '[uiTimeRangePickerTrigger]',
        'ng-template[uiTimeRangePickerPortal]',
        '[uiTimeRangePickerPositioner]',
        '[uiTimeRangePickerPopup]',
        '[uiTimeRangePickerOption]',
        '[uiTimeRangePickerList]',
        '[uiTimeRangePickerColumns]',
        '[uiTimeRangePickerColumn]',
        '[uiTimeRangePickerColumnLabel]',
        '[uiTimeRangePickerPreset]',
        '[uiTimeRangePickerClose]',
      ],
    },
    {
      file: 'angular/date-field/date-field.ts',
      selectors: [
        '[uiDateField]',
        '[uiDateFieldSegment]',
        '[uiDateFieldInput]',
        '[uiDateFieldClear]',
      ],
    },
    {
      file: 'angular/time-field/time-field.ts',
      selectors: [
        '[uiTimeField]',
        '[uiTimeFieldSegment]',
        '[uiTimeFieldInput]',
        '[uiTimeFieldClear]',
      ],
    },
    {
      file: 'angular/date-time-field/date-time-field.ts',
      selectors: [
        '[uiDateTimeField]',
        '[uiDateTimeFieldSegment]',
        '[uiDateTimeFieldInput]',
        '[uiDateTimeFieldClear]',
      ],
    },
    {
      file: 'angular/month-calendar/month-calendar.ts',
      selectors: [
        '[uiMonthCalendarMonth]',
        '[uiMonthCalendarYear]',
        '[uiMonthCalendarCell]',
        '[uiMonthCalendarGridRow]',
        '[uiMonthCalendarGridBody]',
        '[uiMonthCalendarMonthGrid]',
        '[uiMonthCalendarYearGrid]',
        '[uiMonthCalendarHeading]',
        '[uiMonthCalendarViewTrigger]',
        '[uiMonthCalendarPrevButton]',
        '[uiMonthCalendarNextButton]',
        '[uiMonthCalendarContent]',
        '[uiMonthCalendar]',
      ],
    },
    {
      file: 'angular/month-range-calendar/month-range-calendar.ts',
      selectors: ['[uiMonthRangeCalendar]'],
    },
    {
      file: 'angular/year-calendar/year-calendar.ts',
      selectors: [
        '[uiYearCalendarYear]',
        '[uiYearCalendarCell]',
        '[uiYearCalendarGridRow]',
        '[uiYearCalendarGridBody]',
        '[uiYearCalendarYearGrid]',
        '[uiYearCalendarHeading]',
        '[uiYearCalendarPrevButton]',
        '[uiYearCalendarNextButton]',
        '[uiYearCalendarContent]',
        '[uiYearCalendar]',
      ],
    },
    {
      file: 'angular/year-range-calendar/year-range-calendar.ts',
      selectors: ['[uiYearRangeCalendar]'],
    },
    {
      file: 'angular/month-picker/month-picker.ts',
      selectors: [
        '[uiMonthPicker]',
        '[uiMonthPickerControl]',
        '[uiMonthPickerSegment]',
        '[uiMonthPickerInput]',
        '[uiMonthPickerClear]',
        '[uiMonthPickerTrigger]',
        'ng-template[uiMonthPickerPortal]',
        '[uiMonthPickerPositioner]',
        '[uiMonthPickerPopup]',
        '[uiMonthPickerCalendar]',
        '[uiMonthPickerPreset]',
        '[uiMonthPickerClose]',
      ],
    },
    {
      file: 'angular/month-range-picker/month-range-picker.ts',
      selectors: [
        '[uiMonthRangePicker]',
        '[uiMonthRangePickerControl]',
        '[uiMonthRangePickerSegment]',
        '[uiMonthRangePickerInput]',
        '[uiMonthRangePickerSeparator]',
        '[uiMonthRangePickerClear]',
        '[uiMonthRangePickerTrigger]',
        'ng-template[uiMonthRangePickerPortal]',
        '[uiMonthRangePickerPositioner]',
        '[uiMonthRangePickerPopup]',
        '[uiMonthRangePickerCalendar]',
        '[uiMonthRangePickerPreset]',
        '[uiMonthRangePickerClose]',
      ],
    },
    {
      file: 'angular/year-picker/year-picker.ts',
      selectors: [
        '[uiYearPicker]',
        '[uiYearPickerControl]',
        '[uiYearPickerSegment]',
        '[uiYearPickerInput]',
        '[uiYearPickerClear]',
        '[uiYearPickerTrigger]',
        'ng-template[uiYearPickerPortal]',
        '[uiYearPickerPositioner]',
        '[uiYearPickerPopup]',
        '[uiYearPickerCalendar]',
        '[uiYearPickerPreset]',
        '[uiYearPickerClose]',
      ],
    },
    {
      file: 'angular/year-range-picker/year-range-picker.ts',
      selectors: [
        '[uiYearRangePicker]',
        '[uiYearRangePickerControl]',
        '[uiYearRangePickerSegment]',
        '[uiYearRangePickerInput]',
        '[uiYearRangePickerSeparator]',
        '[uiYearRangePickerClear]',
        '[uiYearRangePickerTrigger]',
        'ng-template[uiYearRangePickerPortal]',
        '[uiYearRangePickerPositioner]',
        '[uiYearRangePickerPopup]',
        '[uiYearRangePickerCalendar]',
        '[uiYearRangePickerPreset]',
        '[uiYearRangePickerClose]',
      ],
    },
    {
      file: 'angular/month-field/month-field.ts',
      selectors: [
        '[uiMonthField]',
        '[uiMonthFieldSegment]',
        '[uiMonthFieldInput]',
        '[uiMonthFieldClear]',
      ],
    },
    {
      file: 'angular/year-field/year-field.ts',
      selectors: [
        '[uiYearField]',
        '[uiYearFieldSegment]',
        '[uiYearFieldInput]',
        '[uiYearFieldClear]',
      ],
    },
    {
      file: 'angular/listbox/listbox.ts',
      selectors: [
        '[uiListbox]',
        '[uiListboxItem]',
        '[uiListboxItemText]',
        '[uiListboxItemIndicator]',
        '[uiListboxGroup]',
        '[uiListboxGroupLabel]',
        '[uiListboxSeparator]',
        '[uiListboxEmpty]',
      ],
    },
    {
      file: 'angular/stepper/stepper.ts',
      selectors: [
        '[uiStepper]',
        '[uiStepperList]',
        '[uiStepperItem]',
        '[uiStepperTrigger]',
        '[uiStepperIndicator]',
        '[uiStepperTitle]',
        '[uiStepperDescription]',
        '[uiStepperSeparator]',
        '[uiStepperPanel]',
        '[uiStepperPrevious]',
        '[uiStepperNext]',
        '[uiStepperValue]',
      ],
    },
    {
      file: 'angular/password-input/password-input.ts',
      selectors: [
        '[uiPasswordInput]',
        '[uiPasswordInputInput]',
        '[uiPasswordInputIndicator]',
        '[uiPasswordInputToggle]',
      ],
    },
    {
      file: 'angular/masked-input/masked-input.ts',
      selectors: ['[uiMaskedInput]', '[uiMaskedInputInput]', '[uiMaskedInputGuide]'],
    },
    {
      file: 'angular/currency-input/currency-input.ts',
      selectors: ['[uiCurrencyInput]', '[uiCurrencyInputInput]', '[uiCurrencyInputSymbol]'],
    },
    {
      file: 'angular/textarea-autosize/textarea-autosize.ts',
      selectors: ['[uiTextareaAutosize]'],
    },
    {
      file: 'angular/tags-input/tags-input.ts',
      selectors: [
        '[uiTagsInput]',
        '[uiTagsInputList]',
        '[uiTagsInputTag]',
        '[uiTagsInputTagContent]',
        '[uiTagsInputTagText]',
        '[uiTagsInputTagRemove]',
        '[uiTagsInputTagEditInput]',
        '[uiTagsInputInput]',
        '[uiTagsInputClear]',
      ],
    },
    {
      file: 'angular/tag-group/tag-group.ts',
      selectors: [
        '[uiTagGroup]',
        '[uiTagGroupTag]',
        '[uiTagGroupTagContent]',
        '[uiTagGroupTagText]',
        '[uiTagGroupTagRemove]',
        '[uiTagGroupEmpty]',
      ],
    },
    {
      file: 'angular/tour/tour.ts',
      selectors: [
        '[uiTour]',
        '[uiTourTrigger]',
        'ng-template[uiTourPortal]',
        '[uiTourBackdrop]',
        '[uiTourSpotlight]',
        '[uiTourPositioner]',
        '[uiTourPopup]',
        '[uiTourArrow]',
        '[uiTourTitle]',
        '[uiTourDescription]',
        '[uiTourProgress]',
        '[uiTourPrevious]',
        '[uiTourNext]',
        '[uiTourSkip]',
        '[uiTourClose]',
      ],
    },
    {
      file: 'angular/editable/editable.ts',
      selectors: [
        '[uiEditable]',
        '[uiEditablePreview]',
        '[uiEditableInput]',
        '[uiEditableEditTrigger]',
        '[uiEditableSubmitTrigger]',
        '[uiEditableCancelTrigger]',
      ],
    },
    {
      file: 'angular/search-field/search-field.ts',
      selectors: [
        '[uiSearchField]',
        '[uiSearchFieldInput]',
        '[uiSearchFieldIcon]',
        '[uiSearchFieldClear]',
      ],
    },
    {
      file: 'angular/cascader/cascader.ts',
      selectors: [
        '[uiCascader]',
        '[uiCascaderLabel]',
        '[uiCascaderIcon]',
        '[uiCascaderTrigger]',
        '[uiCascaderValue]',
        '[uiCascaderClear]',
        'ng-template[uiCascaderPortal]',
        '[uiCascaderBackdrop]',
        '[uiCascaderPositioner]',
        '[uiCascaderPopup]',
        '[uiCascaderArrow]',
        '[uiCascaderInput]',
        '[uiCascaderColumns]',
        '[uiCascaderColumn]',
        '[uiCascaderItem]',
        '[uiCascaderItemText]',
        '[uiCascaderItemIndicator]',
        '[uiCascaderItemIcon]',
        '[uiCascaderEmpty]',
        '[uiCascaderStatus]',
      ],
    },
    {
      file: 'angular/image-cropper/image-cropper.ts',
      selectors: [
        '[uiImageCropper]',
        '[uiImageCropperViewport]',
        '[uiImageCropperImage]',
        '[uiImageCropperArea]',
        '[uiImageCropperHandle]',
        '[uiImageCropperGrid]',
        '[uiImageCropperStatus]',
      ],
    },
    {
      file: 'angular/signature-pad/signature-pad.ts',
      selectors: [
        '[uiSignaturePad]',
        '[uiSignaturePadControl]',
        '[uiSignaturePadStrokes]',
        '[uiSignaturePadGuide]',
        '[uiSignaturePadUndo]',
        '[uiSignaturePadRedo]',
        '[uiSignaturePadClear]',
      ],
    },
    { file: 'angular/focus-trap/focus-trap.ts', selectors: ['[uiFocusTrap]'] },
    {
      file: 'angular/meter-group/meter-group.ts',
      selectors: [
        '[uiMeterGroup]',
        '[uiMeterGroupLabel]',
        '[uiMeterGroupValue]',
        '[uiMeterGroupTrack]',
        '[uiMeterGroupIndicator]',
        '[uiMeterGroupItem]',
        '[uiMeterGroupItemLabel]',
        '[uiMeterGroupItemValue]',
      ],
    },
    {
      file: 'angular/progress-group/progress-group.ts',
      selectors: [
        '[uiProgressGroup]',
        '[uiProgressGroupLabel]',
        '[uiProgressGroupValue]',
        '[uiProgressGroupTrack]',
        '[uiProgressGroupIndicator]',
        '[uiProgressGroupItem]',
        '[uiProgressGroupItemLabel]',
        '[uiProgressGroupItemValue]',
      ],
    },
    {
      file: 'angular/angle-slider/angle-slider.ts',
      selectors: [
        '[uiAngleSlider]',
        '[uiAngleSliderLabel]',
        '[uiAngleSliderControl]',
        '[uiAngleSliderIndicator]',
        '[uiAngleSliderMarker]',
        '[uiAngleSliderThumb]',
        '[uiAngleSliderValue]',
      ],
    },
    {
      file: 'angular/clipboard/clipboard.ts',
      selectors: [
        '[uiClipboard]',
        '[uiClipboardLabel]',
        '[uiClipboardInput]',
        '[uiClipboardValue]',
        '[uiClipboardTrigger]',
        '[uiClipboardIndicator]',
      ],
    },
    {
      file: 'angular/qr-code/qr-code.ts',
      selectors: [
        '[uiQrCode]',
        '[uiQrCodeFrame]',
        '[uiQrCodePattern]',
        '[uiQrCodeOverlay]',
        '[uiQrCodeDownloadTrigger]',
      ],
    },
    {
      file: 'angular/timer/timer.ts',
      selectors: [
        '[uiTimer]',
        '[uiTimerLabel]',
        '[uiTimerValue]',
        '[uiTimerSegment]',
        '[uiTimerSegmentLabel]',
        '[uiTimerSeparator]',
        '[uiTimerTrigger]',
      ],
    },
    {
      file: 'angular/floating-panel/floating-panel.ts',
      selectors: [
        '[uiFloatingPanel]',
        '[uiFloatingPanelTrigger]',
        'ng-template[uiFloatingPanelPortal]',
        '[uiFloatingPanelPopup]',
        '[uiFloatingPanelDragHandle]',
        '[uiFloatingPanelTitle]',
        '[uiFloatingPanelDescription]',
        '[uiFloatingPanelBody]',
        '[uiFloatingPanelMinimize]',
        '[uiFloatingPanelMaximize]',
        '[uiFloatingPanelClose]',
        '[uiFloatingPanelResizeHandle]',
      ],
    },
    {
      file: 'angular/marquee/marquee.ts',
      selectors: [
        '[uiMarquee]',
        '[uiMarqueePlayControl]',
        '[uiMarqueeViewport]',
        'ng-template[uiMarqueeContent]',
        '[uiMarqueeContentElement]',
      ],
    },
    {
      file: 'angular/scheduler/scheduler.ts',
      selectors: [
        '[uiScheduler]',
        '[uiSchedulerHeading]',
        '[uiSchedulerPrevButton]',
        '[uiSchedulerNextButton]',
        '[uiSchedulerTodayButton]',
        '[uiSchedulerGrid]',
        'ng-template[uiSchedulerGridContent]',
        '[uiSchedulerGridHeader]',
        '[uiSchedulerGridBody]',
        '[uiSchedulerGridRow]',
        '[uiSchedulerHeaderCell]',
        '[uiSchedulerRowHeader]',
        '[uiSchedulerSlot]',
        '[uiSchedulerEvent]',
        '[uiSchedulerMoveHandle]',
        '[uiSchedulerResizeHandle]',
        '[uiSchedulerPlaceholder]',
        '[uiSchedulerNowIndicator]',
        '[uiSchedulerMoreButton]',
        '[uiSchedulerAgenda]',
        'ng-template[uiSchedulerAgendaContent]',
        '[uiSchedulerAgendaDay]',
        '[uiSchedulerAgendaHeading]',
        '[uiSchedulerEmpty]',
      ],
    },
    {
      file: 'angular/emoji-picker/emoji-picker.ts',
      selectors: [
        '[uiEmojiPicker]',
        '[uiEmojiPickerSearch]',
        '[uiEmojiPickerSearchClear]',
        '[uiEmojiPickerCategories]',
        '[uiEmojiPickerCategory]',
        '[uiEmojiPickerViewport]',
        '[uiEmojiPickerLoading]',
        '[uiEmojiPickerError]',
        '[uiEmojiPickerEmpty]',
        '[uiEmojiPickerList]',
        '[uiEmojiPickerGroup]',
        '[uiEmojiPickerGroupLabel]',
        '[uiEmojiPickerRow]',
        '[uiEmojiPickerItem]',
        '[uiEmojiPickerActiveEmoji]',
        '[uiEmojiPickerSkinTone]',
        '[uiEmojiPickerSkinToneItem]',
      ],
    },
    {
      file: 'angular/phone-input/phone-input.ts',
      selectors: [
        '[uiPhoneInput]',
        '[uiPhoneInputTrigger]',
        '[uiPhoneInputValue]',
        '[uiPhoneInputFlag]',
        '[uiPhoneInputCallingCode]',
        '[uiPhoneInputIcon]',
        '[uiPhoneInputInput]',
        'ng-template[uiPhoneInputPortal]',
        '[uiPhoneInputPositioner]',
        '[uiPhoneInputPopup]',
        '[uiPhoneInputSearch]',
        '[uiPhoneInputList]',
        '[uiPhoneInputGroup]',
        '[uiPhoneInputGroupLabel]',
        '[uiPhoneInputSeparator]',
        '[uiPhoneInputItem]',
        '[uiPhoneInputItemIndicator]',
        '[uiPhoneInputEmpty]',
        '[uiPhoneInputStatus]',
      ],
    },
    {
      file: 'angular/mention-input/mention-input.ts',
      selectors: [
        '[uiMentionInput]',
        '[uiMentionInputInput]',
        'ng-template[uiMentionInputPortal]',
        '[uiMentionInputPositioner]',
        '[uiMentionInputPopup]',
        '[uiMentionInputArrow]',
        '[uiMentionInputList]',
        '[uiMentionInputItem]',
        '[uiMentionInputEmpty]',
        '[uiMentionInputGroup]',
        '[uiMentionInputGroupLabel]',
        'ng-template[uiMentionInputCollection]',
        '[uiMentionInputRow]',
        '[uiMentionInputSeparator]',
      ],
    },
    {
      file: 'angular/autocomplete/autocomplete.ts',
      selectors: [
        '[uiAutocomplete]',
        '[uiAutocompleteValue]',
        '[uiAutocompleteTrigger]',
        '[uiAutocompleteInputGroup]',
        '[uiAutocompleteInput]',
        '[uiAutocompleteIcon]',
        '[uiAutocompleteClear]',
        '[uiAutocompleteList]',
        '[uiAutocompleteStatus]',
        'ng-template[uiAutocompletePortal]',
        '[uiAutocompleteBackdrop]',
        '[uiAutocompletePositioner]',
        '[uiAutocompletePopup]',
        '[uiAutocompleteArrow]',
        '[uiAutocompleteGroup]',
        '[uiAutocompleteGroupLabel]',
        '[uiAutocompleteItem]',
        '[uiAutocompleteRow]',
        'ng-template[uiAutocompleteCollection]',
        '[uiAutocompleteEmpty]',
        '[uiAutocompleteSeparator]',
      ],
    },
    {
      file: 'angular/spotlight/spotlight.ts',
      selectors: [
        '[uiSpotlight]',
        '[uiSpotlightTrigger]',
        'ng-template[uiSpotlightPortal]',
        '[uiSpotlightBackdrop]',
        '[uiSpotlightViewport]',
        '[uiSpotlightPopup]',
        '[uiSpotlightTitle]',
        '[uiSpotlightDescription]',
        '[uiSpotlightClose]',
        '[uiSpotlightInput]',
        '[uiSpotlightList]',
        '[uiSpotlightGroup]',
        '[uiSpotlightGroupLabel]',
        'ng-template[uiSpotlightCollection]',
        '[uiSpotlightItem]',
        '[uiSpotlightSeparator]',
        '[uiSpotlightEmpty]',
        '[uiSpotlightStatus]',
      ],
    },
    {
      file: 'angular/prompt-input/prompt-input.ts',
      selectors: ['[uiPromptInput]', 'textarea[uiPromptInputInput]', '[uiPromptInputSubmit]'],
    },
    {
      file: 'angular/segment-group/segment-group.ts',
      selectors: ['[uiSegmentGroup]', '[uiSegmentGroupIndicator]', '[uiSegmentGroupItem]'],
    },
    {
      file: 'angular/media-player/media-player.ts',
      selectors: [
        '[uiMediaPlayer]',
        '[uiMediaPlayerMedia]',
        '[uiMediaPlayerControls]',
        '[uiMediaPlayerPlayButton]',
        '[uiMediaPlayerSeekButton]',
        '[uiMediaPlayerSeek]',
        '[uiMediaPlayerSeekControl]',
        '[uiMediaPlayerSeekTrack]',
        '[uiMediaPlayerSeekBuffered]',
        '[uiMediaPlayerSeekIndicator]',
        '[uiMediaPlayerSeekThumb]',
        '[uiMediaPlayerTime]',
        '[uiMediaPlayerMuteButton]',
        '[uiMediaPlayerVolume]',
        '[uiMediaPlayerVolumeControl]',
        '[uiMediaPlayerVolumeTrack]',
        '[uiMediaPlayerVolumeIndicator]',
        '[uiMediaPlayerVolumeThumb]',
        '[uiMediaPlayerCaptionsButton]',
        '[uiMediaPlayerPictureInPictureButton]',
        '[uiMediaPlayerFullscreenButton]',
        '[uiMediaPlayerError]',
      ],
    },
    {
      file: 'angular/transfer-list/transfer-list.ts',
      selectors: [
        '[uiTransferList]',
        '[uiTransferListSource]',
        '[uiTransferListTarget]',
        '[uiTransferListLabel]',
        '[uiTransferListFilter]',
        '[uiTransferListList]',
        '[uiTransferListItem]',
        '[uiTransferListItemText]',
        '[uiTransferListItemIndicator]',
        '[uiTransferListEmpty]',
        '[uiTransferListActions]',
        '[uiTransferListAction]',
      ],
    },
    {
      file: 'angular/lightbox/lightbox.ts',
      selectors: [
        '[uiLightbox]',
        '[uiLightboxTrigger]',
        'ng-template[uiLightboxPortal]',
        '[uiLightboxBackdrop]',
        '[uiLightboxPopup]',
        '[uiLightboxTitle]',
        '[uiLightboxClose]',
        '[uiLightboxPrevious]',
        '[uiLightboxNext]',
        '[uiLightboxValue]',
        '[uiLightboxZoomIn]',
        '[uiLightboxZoomOut]',
        '[uiLightboxAutoplayControl]',
        '[uiLightboxFullscreenButton]',
        '[uiLightboxViewport]',
        '[uiLightboxSlide]',
        '[uiLightboxImage]',
        '[uiLightboxCaption]',
        '[uiLightboxThumbnails]',
        '[uiLightboxThumbnail]',
        '[uiLightboxBar]',
        '[uiLightboxStage]',
      ],
    },
    {
      file: 'angular/image-compare/image-compare.ts',
      selectors: [
        '[uiImageCompare]',
        '[uiImageCompareBefore]',
        '[uiImageCompareAfter]',
        '[uiImageCompareDivider]',
        '[uiImageCompareHandle]',
      ],
    },
    {
      file: 'angular/agent-avatar/agent-avatar.ts',
      selectors: ['[uiAgentAvatar]', '[uiAgentAvatarFace]'],
    },
    {
      file: 'angular/popconfirm/popconfirm.ts',
      selectors: [
        '[uiPopconfirm]',
        '[uiPopconfirmTrigger]',
        'ng-template[uiPopconfirmPortal]',
        '[uiPopconfirmPositioner]',
        '[uiPopconfirmPopup]',
        '[uiPopconfirmArrow]',
        '[uiPopconfirmHeader]',
        '[uiPopconfirmTitle]',
        '[uiPopconfirmDescription]',
        '[uiPopconfirmFooter]',
        '[uiPopconfirmCancel]',
        '[uiPopconfirmConfirm]',
      ],
    },
    {
      file: 'angular/skip-nav-link/skip-nav-link.ts',
      selectors: ['[uiSkipNavLink]'],
    },
    {
      file: 'angular/overflow-list/overflow-list.ts',
      selectors: ['[uiOverflowList]', '[uiOverflowListItem]', '[uiOverflowListIndicator]'],
    },
    {
      file: 'angular/animated-image/animated-image.ts',
      selectors: [
        '[uiAnimatedImage]',
        '[uiAnimatedImagePlayControl]',
        '[uiAnimatedImageImage]',
        '[uiAnimatedImageStill]',
        '[uiAnimatedImagePicture]',
        '[uiAnimatedImageSource]',
      ],
    },
    {
      file: 'angular/camera-capture/camera-capture.ts',
      selectors: [
        '[uiCameraCapture]',
        '[uiCameraCaptureVideo]',
        '[uiCameraCapturePreview]',
        '[uiCameraCaptureStartTrigger]',
        '[uiCameraCaptureCaptureTrigger]',
        '[uiCameraCaptureConfirmTrigger]',
        '[uiCameraCaptureRetakeTrigger]',
        '[uiCameraCaptureStopTrigger]',
        '[uiCameraCaptureDeviceSelect]',
        '[uiCameraCaptureErrorMessage]',
      ],
    },
    {
      file: 'angular/citation/citation.ts',
      selectors: [
        '[uiCitation]',
        '[uiCitationTrigger]',
        '[uiCitationNoteRef]',
        '[uiCitationPortal]',
        '[uiCitationPositioner]',
        '[uiCitationPopup]',
        '[uiCitationArrow]',
        '[uiCitationViewport]',
        '[uiCitationClose]',
        '[uiCitationTitle]',
        '[uiCitationPage]',
        '[uiCitationPrevious]',
        '[uiCitationNext]',
        '[uiCitationStatus]',
        '[uiCitationListLink]',
        '[uiCitationList]',
        '[uiCitationListItem]',
        '[uiCitationBackLink]',
      ],
    },
    {
      file: 'angular/inline-completion/inline-completion.ts',
      selectors: [
        '[uiInlineCompletion]',
        '[uiInlineCompletionInput]',
        '[uiInlineCompletionGhost]',
        '[uiInlineCompletionAccept]',
      ],
    },
    {
      file: 'angular/log/log.ts',
      selectors: [
        '[uiLog]',
        '[uiLogViewport]',
        '[uiLogContent]',
        '[uiLogItem]',
        '[uiLogJumpToEnd]',
        '[uiLogStatus]',
      ],
    },
    {
      file: 'angular/message-thread/message-thread.ts',
      selectors: [
        '[uiMessageThread]',
        '[uiMessageThreadViewport]',
        '[uiMessageThreadContent]',
        '[uiMessageThreadMessage]',
        '[uiMessageThreadAuthor]',
        '[uiMessageThreadTime]',
        '[uiMessageThreadBody]',
        '[uiMessageThreadDateSeparator]',
        '[uiMessageThreadUnreadMarker]',
        '[uiMessageThreadBranches]',
        '[uiMessageThreadBranchPrevious]',
        '[uiMessageThreadBranchNext]',
        '[uiMessageThreadBranchCount]',
        '[uiMessageThreadJumpToEnd]',
        '[uiMessageThreadStatus]',
      ],
    },
    {
      file: 'angular/reasoning-disclosure/reasoning-disclosure.ts',
      selectors: [
        '[uiReasoningDisclosure]',
        '[uiReasoningDisclosureTrigger]',
        '[uiReasoningDisclosureTime]',
        '[uiReasoningDisclosurePanel]',
        '[uiReasoningDisclosureViewport]',
        '[uiReasoningDisclosureStatus]',
      ],
    },
    {
      file: 'angular/stories/stories.ts',
      selectors: [
        '[uiStories]',
        '[uiStoriesProgress]',
        '[uiStoriesProgressSegment]',
        '[uiStoriesAutoplayControl]',
        '[uiStoriesMuteButton]',
        '[uiStoriesViewport]',
        '[uiStoriesItem]',
        '[uiStoriesPrevious]',
        '[uiStoriesNext]',
      ],
    },
    {
      file: 'angular/voice-recorder/voice-recorder.ts',
      selectors: [
        '[uiVoiceRecorder]',
        '[uiVoiceRecorderTrigger]',
        '[uiVoiceRecorderPause]',
        '[uiVoiceRecorderCancel]',
        '[uiVoiceRecorderTime]',
        '[uiVoiceRecorderWaveform]',
        '[uiVoiceRecorderAudio]',
        '[uiVoiceRecorderError]',
        '[uiVoiceRecorderStatus]',
      ],
    },
    {
      file: 'angular/zoomable-view/zoomable-view.ts',
      selectors: [
        '[uiZoomableView]',
        '[uiZoomableViewViewport]',
        '[uiZoomableViewContent]',
        '[uiZoomableViewZoomOut]',
        '[uiZoomableViewValue]',
        '[uiZoomableViewZoomIn]',
        '[uiZoomableViewReset]',
        '[uiZoomableViewPan]',
      ],
    },
    {
      file: 'angular/infinite-scroll/infinite-scroll.ts',
      selectors: [
        '[uiInfiniteScroll]',
        '[uiInfiniteScrollFeed]',
        '[uiInfiniteScrollArticle]',
        '[uiInfiniteScrollSentinel]',
        '[uiInfiniteScrollTrigger]',
        '[uiInfiniteScrollLoading]',
        '[uiInfiniteScrollError]',
        '[uiInfiniteScrollEnd]',
      ],
    },
  ])('$file selects each part with the ui prefix and its exported name', ({ file, selectors }) => {
    expect([...read(file).matchAll(/selector: '([^']+)'/g)].map((m) => m[1])).toEqual(selectors)
  })

  it.each([
    { name: 'button', part: 'Button' },
    { name: 'toggle', part: 'Toggle' },
  ])('takes $nameVariants from styles/$name.ts and re-exports it', ({ name, part }) => {
    const source = read(`angular/${name}/${name}.ts`)
    expect(source).toContain(`import { ${name}Variants } from '../../styles/${name}.ts'`)
    expect(source).toContain(`export { ${part}, ${name}Variants }`)
  })

  it.each(angularUiItems().map((name) => ({ name })))(
    'angular/$name imports every class string from its style module or another item',
    ({ name }) => {
      const source = read(`angular/${name}/${name}.ts`)
      // A class string written in the file would be a quoted Tailwind utility.
      expect(source).not.toMatch(/class(Name)?:? ?=? ?['"`][a-z-]+:/)
      expect(source).not.toMatch(/\bclass="[^"{]/)
    },
  )
})
