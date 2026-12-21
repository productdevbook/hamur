# vue

Thin Vue markup over `@hamur/ui-vue` in shadcn-vue's layout (`<name>/<Part>.vue` with
`index.ts`, installed under `components/ui/<name>/`). Owner: vue-engineer. Rules: `docs/design/10-ui.md`.

| Folder                  | Exports (shadcn base-vega's, the same as the React file's)                                                                                                                                                                                                                                                                                                                                      |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `button/`               | `Button`, `buttonVariants` (re-exported from `styles/button.ts`)                                                                                                                                                                                                                                                                                                                                |
| `dialog/`               | `Dialog`, `DialogTrigger`, `DialogPortal`, `DialogClose`, `DialogOverlay`, `DialogContent`, `DialogHeader`, `DialogFooter`, `DialogTitle`, `DialogDescription`                                                                                                                                                                                                                                  |
| `card/`                 | `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardAction`, `CardContent`, `CardFooter`                                                                                                                                                                                                                                                                                                 |
| `badge/`                | `Badge`, `badgeVariants`                                                                                                                                                                                                                                                                                                                                                                        |
| `alert/`                | `Alert`, `AlertTitle`, `AlertDescription`, `AlertAction`                                                                                                                                                                                                                                                                                                                                        |
| `skeleton/`             | `Skeleton`                                                                                                                                                                                                                                                                                                                                                                                      |
| `table/`                | `Table`, `TableHeader`, `TableBody`, `TableFooter`, `TableHead`, `TableRow`, `TableCell`, `TableCaption`                                                                                                                                                                                                                                                                                        |
| `breadcrumb/`           | `Breadcrumb`, `BreadcrumbList`, `BreadcrumbItem`, `BreadcrumbLink`, `BreadcrumbPage`, `BreadcrumbSeparator`, `BreadcrumbEllipsis`                                                                                                                                                                                                                                                               |
| `pagination/`           | `Pagination`, `PaginationContent`, `PaginationItem`, `PaginationLink`, `PaginationPrevious`, `PaginationNext`, `PaginationEllipsis`                                                                                                                                                                                                                                                             |
| `kbd/`                  | `Kbd`, `KbdGroup`                                                                                                                                                                                                                                                                                                                                                                               |
| `spinner/`              | `Spinner`                                                                                                                                                                                                                                                                                                                                                                                       |
| `empty/`                | `Empty`, `EmptyHeader`, `EmptyMedia`, `EmptyTitle`, `EmptyDescription`, `EmptyContent`                                                                                                                                                                                                                                                                                                          |
| `item/`                 | `Item`, `ItemGroup`, `ItemSeparator`, `ItemMedia`, `ItemContent`, `ItemTitle`, `ItemDescription`, `ItemActions`, `ItemHeader`, `ItemFooter`                                                                                                                                                                                                                                                     |
| `button-group/`         | `ButtonGroup`, `ButtonGroupText`, `ButtonGroupSeparator`, `buttonGroupVariants`                                                                                                                                                                                                                                                                                                                 |
| `input-group/`          | `InputGroup`, `InputGroupAddon`, `InputGroupButton`, `InputGroupText`, `InputGroupInput`, `InputGroupTextarea`                                                                                                                                                                                                                                                                                  |
| `aspect-ratio/`         | `AspectRatio`                                                                                                                                                                                                                                                                                                                                                                                   |
| `separator/`            | `Separator`                                                                                                                                                                                                                                                                                                                                                                                     |
| `input/`                | `Input`                                                                                                                                                                                                                                                                                                                                                                                         |
| `textarea/`             | `Textarea`                                                                                                                                                                                                                                                                                                                                                                                      |
| `label/`                | `Label`                                                                                                                                                                                                                                                                                                                                                                                         |
| `checkbox/`             | `Checkbox`                                                                                                                                                                                                                                                                                                                                                                                      |
| `checkbox-group/`       | `CheckboxGroup`                                                                                                                                                                                                                                                                                                                                                                                 |
| `radio-group/`          | `RadioGroup`, `RadioGroupItem`                                                                                                                                                                                                                                                                                                                                                                  |
| `switch/`               | `Switch`                                                                                                                                                                                                                                                                                                                                                                                        |
| `slider/`               | `Slider`                                                                                                                                                                                                                                                                                                                                                                                        |
| `toggle/`               | `Toggle`, `toggleVariants`                                                                                                                                                                                                                                                                                                                                                                      |
| `toggle-group/`         | `ToggleGroup`, `ToggleGroupItem`                                                                                                                                                                                                                                                                                                                                                                |
| `select/`               | `Select`, `SelectContent`, `SelectGroup`, `SelectItem`, `SelectLabel`, `SelectScrollDownButton`, `SelectScrollUpButton`, `SelectSeparator`, `SelectTrigger`, `SelectValue`                                                                                                                                                                                                                      |
| `native-select/`        | `NativeSelect`, `NativeSelectOptGroup`, `NativeSelectOption`                                                                                                                                                                                                                                                                                                                                    |
| `combobox/`             | `Combobox`, `ComboboxInput`, `ComboboxContent`, `ComboboxList`, `ComboboxItem`, `ComboboxGroup`, `ComboboxLabel`, `ComboboxCollection`, `ComboboxEmpty`, `ComboboxSeparator`, `ComboboxChips`, `ComboboxChip`, `ComboboxChipsInput`, `ComboboxTrigger`, `ComboboxValue`, `useComboboxAnchor`                                                                                                    |
| `field/`                | `Field`, `FieldLabel`, `FieldDescription`, `FieldError`, `FieldGroup`, `FieldLegend`, `FieldSeparator`, `FieldSet`, `FieldContent`, `FieldTitle`                                                                                                                                                                                                                                                |
| `number-field/`         | `NumberField`, `NumberFieldDecrement`, `NumberFieldGroup`, `NumberFieldIncrement`, `NumberFieldInput`, `NumberFieldScrubArea`, `NumberFieldScrubAreaCursor`                                                                                                                                                                                                                                     |
| `alert-dialog/`         | `AlertDialog`, `AlertDialogAction`, `AlertDialogCancel`, `AlertDialogContent`, `AlertDialogDescription`, `AlertDialogFooter`, `AlertDialogHeader`, `AlertDialogMedia`, `AlertDialogOverlay`, `AlertDialogPortal`, `AlertDialogTitle`, `AlertDialogTrigger`                                                                                                                                      |
| `sheet/`                | `Sheet`, `SheetClose`, `SheetContent`, `SheetDescription`, `SheetFooter`, `SheetHeader`, `SheetTitle`, `SheetTrigger`                                                                                                                                                                                                                                                                           |
| `popover/`              | `Popover`, `PopoverContent`, `PopoverDescription`, `PopoverHeader`, `PopoverTitle`, `PopoverTrigger`                                                                                                                                                                                                                                                                                            |
| `tooltip/`              | `Tooltip`, `TooltipContent`, `TooltipProvider`, `TooltipTrigger`                                                                                                                                                                                                                                                                                                                                |
| `hover-card/`           | `HoverCard`, `HoverCardContent`, `HoverCardTrigger`                                                                                                                                                                                                                                                                                                                                             |
| `dropdown-menu/`        | `DropdownMenu`, `DropdownMenuCheckboxItem`, `DropdownMenuContent`, `DropdownMenuGroup`, `DropdownMenuItem`, `DropdownMenuLabel`, `DropdownMenuPortal`, `DropdownMenuRadioGroup`, `DropdownMenuRadioItem`, `DropdownMenuSeparator`, `DropdownMenuShortcut`, `DropdownMenuSub`, `DropdownMenuSubContent`, `DropdownMenuSubTrigger`, `DropdownMenuTrigger`                                         |
| `context-menu/`         | `ContextMenu`, `ContextMenuCheckboxItem`, `ContextMenuContent`, `ContextMenuGroup`, `ContextMenuItem`, `ContextMenuLabel`, `ContextMenuPortal`, `ContextMenuRadioGroup`, `ContextMenuRadioItem`, `ContextMenuSeparator`, `ContextMenuShortcut`, `ContextMenuSub`, `ContextMenuSubContent`, `ContextMenuSubTrigger`, `ContextMenuTrigger`                                                        |
| `menubar/`              | `Menubar`, `MenubarCheckboxItem`, `MenubarContent`, `MenubarGroup`, `MenubarItem`, `MenubarLabel`, `MenubarMenu`, `MenubarPortal`, `MenubarRadioGroup`, `MenubarRadioItem`, `MenubarSeparator`, `MenubarShortcut`, `MenubarSub`, `MenubarSubContent`, `MenubarSubTrigger`, `MenubarTrigger`                                                                                                     |
| `navigation-menu/`      | `NavigationMenu`, `NavigationMenuContent`, `NavigationMenuIndicator`, `NavigationMenuItem`, `NavigationMenuLink`, `NavigationMenuList`, `NavigationMenuPositioner`, `NavigationMenuTrigger`, `navigationMenuTriggerStyle`                                                                                                                                                                       |
| `accordion/`            | `Accordion`, `AccordionContent`, `AccordionItem`, `AccordionTrigger`                                                                                                                                                                                                                                                                                                                            |
| `collapsible/`          | `Collapsible`, `CollapsibleContent`, `CollapsibleTrigger`                                                                                                                                                                                                                                                                                                                                       |
| `tabs/`                 | `Tabs`, `TabsContent`, `TabsList`, `TabsTrigger`, `tabsListVariants`                                                                                                                                                                                                                                                                                                                            |
| `avatar/`               | `Avatar`, `AvatarBadge`, `AvatarFallback`, `AvatarGroup`, `AvatarGroupCount`, `AvatarImage`                                                                                                                                                                                                                                                                                                     |
| `progress/`             | `Progress`, `ProgressIndicator`, `ProgressLabel`, `ProgressTrack`, `ProgressValue`                                                                                                                                                                                                                                                                                                              |
| `meter/`                | `Meter`, `MeterIndicator`, `MeterLabel`, `MeterTrack`, `MeterValue`                                                                                                                                                                                                                                                                                                                             |
| `scroll-area/`          | `ScrollArea`, `ScrollBar`                                                                                                                                                                                                                                                                                                                                                                       |
| `toolbar/`              | `Toolbar`, `ToolbarButton`, `ToolbarGroup`, `ToolbarInput`, `ToolbarLink`, `ToolbarSeparator`                                                                                                                                                                                                                                                                                                   |
| `toast/`                | `Toaster`, `Toast`, `ToastAction`, `ToastClose`, `ToastContent`, `ToastDescription`, `ToastPortal`, `ToastProvider`, `ToastTitle`, `ToastViewport`, `createToastManager`, `toast`, `useToastManager`                                                                                                                                                                                            |
| `drawer/`               | `Drawer`, `DrawerPortal`, `DrawerOverlay`, `DrawerSwipeHandle`, `DrawerTrigger`, `DrawerClose`, `DrawerContent`, `DrawerHeader`, `DrawerFooter`, `DrawerTitle`, `DrawerDescription`                                                                                                                                                                                                             |
| `input-otp/`            | `InputOTP`, `InputOTPGroup`, `InputOTPSlot`, `InputOTPSeparator`                                                                                                                                                                                                                                                                                                                                |
| `command/`              | `Command`, `CommandDialog`, `CommandInput`, `CommandList`, `CommandEmpty`, `CommandGroup`, `CommandItem`, `CommandShortcut`, `CommandSeparator`                                                                                                                                                                                                                                                 |
| `form/`                 | `Form`, `FormControl`, `FormDescription`, `FormField`, `FormItem`, `FormLabel`, `FormMessage`                                                                                                                                                                                                                                                                                                   |
| `sidebar/`              | `Sidebar`, `SidebarContent`, `SidebarFooter`, `SidebarGroup`, `SidebarGroupAction`, `SidebarGroupContent`, `SidebarGroupLabel`, `SidebarHeader`, `SidebarInput`, `SidebarInset`, `SidebarMenu`, `SidebarMenuAction`, `SidebarMenuBadge`, `SidebarMenuButton`, …, `SidebarTrigger`, `useSidebar`                                                                                                 |
| `data-table/`           | `DataTable`, `DataTableBody`, `DataTableCaption`, `DataTableCell`, `DataTableColumnHeader`, `DataTableEmpty`, `DataTableFooter`, `DataTableHeader`, `DataTablePagination`, `DataTableRow`, `DataTableRowCheckbox`, `DataTableRowHeader`, `DataTableSelectAllCheckbox`, `DataTableSortTrigger`, `DataTableViewOptions`                                                                           |
| `carousel/`             | `Carousel`, `CarouselAutoplayControl`, `CarouselContent`, `CarouselItem`, `CarouselNext`, `CarouselPrevious`, `useCarousel`, `CarouselApi`                                                                                                                                                                                                                                                      |
| `chart/`                | `ChartContainer`, `ChartLegend`, `ChartLegendContent`, `ChartStyle`, `ChartTooltip`, `ChartTooltipContent`, `ChartConfig`                                                                                                                                                                                                                                                                       |
| `rating/`               | `Rating`, `RatingClear`, `RatingItem`, `RatingValue`                                                                                                                                                                                                                                                                                                                                            |
| `rating-display/`       | `RatingDisplay`, `RatingDisplayItem`                                                                                                                                                                                                                                                                                                                                                            |
| `attachment/`           | `Attachment`, `AttachmentAction`, `AttachmentActions`, `AttachmentContent`, `AttachmentDescription`, `AttachmentGroup`, `AttachmentMedia`, `AttachmentTitle`, `AttachmentTrigger`                                                                                                                                                                                                               |
| `file-upload/`          | `FileUpload`, `FileUploadClear`, `FileUploadDropzone`, `FileUploadItem`, `FileUploadItemError`, `FileUploadItemName`, `FileUploadItemPreview`, `FileUploadItemRemove`, `FileUploadItemSize`, `FileUploadList`, `FileUploadTrigger`                                                                                                                                                              |
| `color-picker/`         | `ColorPicker`, `ColorPickerArea`, `ColorPickerAreaThumb`, `ColorPickerChannelInput`, `ColorPickerChannelSlider`, `ColorPickerChannelSliderThumb`, `ColorPickerClose`, `ColorPickerEyeDropper`, `ColorPickerInput`, `ColorPickerPopup`, `ColorPickerPortal`, `ColorPickerPositioner`, `ColorPickerSwatch`, `ColorPickerTrigger`, `ColorPickerValue`, `ColorPickerWheel`, `ColorPickerWheelThumb` |
| `color-swatch/`         | `ColorSwatch`                                                                                                                                                                                                                                                                                                                                                                                   |
| `color-swatch-picker/`  | `ColorSwatchPicker`, `ColorSwatchPickerItem`                                                                                                                                                                                                                                                                                                                                                    |
| `tree/`                 | `Tree`, `TreeEmpty`, `TreeGroup`, `TreeItem`, `TreeItemContent`, `TreeItemIndicator`, `TreeItemText`, `TreeItemToggle`                                                                                                                                                                                                                                                                          |
| `tree-select/`          | `TreeSelect` and `TreeSelect<Part>` for each of its 19 parts                                                                                                                                                                                                                                                                                                                                    |
| `grid-list/`            | `GridList`, `GridListEmpty`, `GridListGroup`, `GridListGroupLabel`, `GridListItem`, `GridListItemContent`, `GridListItemDescription`, `GridListItemHandle`, `GridListItemIndicator`, `GridListItemText`                                                                                                                                                                                         |
| `date-field/`           | `DateField`, `DateFieldClear`, `DateFieldInput`, `DateFieldSegment`                                                                                                                                                                                                                                                                                                                             |
| `time-field/`           | `TimeField`, `TimeFieldClear`, `TimeFieldInput`, `TimeFieldSegment`                                                                                                                                                                                                                                                                                                                             |
| `date-time-field/`      | `DateTimeField`, `DateTimeFieldClear`, `DateTimeFieldInput`, `DateTimeFieldSegment`                                                                                                                                                                                                                                                                                                             |
| `month-field/`          | `MonthField`, `MonthFieldClear`, `MonthFieldInput`, `MonthFieldSegment`                                                                                                                                                                                                                                                                                                                         |
| `year-field/`           | `YearField`, `YearFieldClear`, `YearFieldInput`, `YearFieldSegment`                                                                                                                                                                                                                                                                                                                             |
| `listbox/`              | `Listbox`, `ListboxEmpty`, `ListboxGroup`, `ListboxGroupLabel`, `ListboxItem`, `ListboxItemIndicator`, `ListboxItemText`, `ListboxSeparator`                                                                                                                                                                                                                                                    |
| `stepper/`              | `Stepper`, `StepperDescription`, `StepperIndicator`, `StepperItem`, `StepperList`, `StepperNext`, `StepperPanel`, `StepperPrevious`, `StepperSeparator`, `StepperTitle`, `StepperTrigger`, `StepperValue`                                                                                                                                                                                       |
| `password-input/`       | `PasswordInput`, `PasswordInputIndicator`, `PasswordInputInput`, `PasswordInputToggle`                                                                                                                                                                                                                                                                                                          |
| `masked-input/`         | `MaskedInput`, `MaskedInputGuide`, `MaskedInputInput`                                                                                                                                                                                                                                                                                                                                           |
| `currency-input/`       | `CurrencyInput`, `CurrencyInputInput`, `CurrencyInputSymbol`                                                                                                                                                                                                                                                                                                                                    |
| `textarea-autosize/`    | `TextareaAutosize`                                                                                                                                                                                                                                                                                                                                                                              |
| `week-calendar/`        | `WeekCalendar`, `WeekCalendar<Part>` for each of its 13 other parts and `WeekCalendarContent`                                                                                                                                                                                                                                                                                                   |
| `week-picker/`          | `WeekPicker` and `WeekPicker<Part>` for each of its 7 other parts                                                                                                                                                                                                                                                                                                                               |
| `sortable-list/`        | `SortableList` and `SortableList<Part>` for each of its 4 other parts                                                                                                                                                                                                                                                                                                                           |
| `tags-input/`           | `TagsInput`, `TagsInputClear`, `TagsInputInput`, `TagsInputList`, `TagsInputTag`, `TagsInputTagContent`, `TagsInputTagEditInput`, `TagsInputTagRemove`, `TagsInputTagText`                                                                                                                                                                                                                      |
| `tag-group/`            | `TagGroup`, `TagGroupEmpty`, `TagGroupTag`, `TagGroupTagContent`, `TagGroupTagRemove`, `TagGroupTagText`                                                                                                                                                                                                                                                                                        |
| `tour/`                 | `Tour`, `TourArrow`, `TourBackdrop`, `TourClose`, `TourDescription`, `TourNext`, `TourPopup`, `TourPortal`, `TourPositioner`, `TourPrevious`, `TourProgress`, `TourSkip`, `TourSpotlight`, `TourTitle`, `TourTrigger`                                                                                                                                                                           |
| `editable/`             | `Editable`, `EditableCancelTrigger`, `EditableEditTrigger`, `EditableInput`, `EditablePreview`, `EditableSubmitTrigger`                                                                                                                                                                                                                                                                         |
| `search-field/`         | `SearchField`, `SearchFieldClear`, `SearchFieldIcon`, `SearchFieldInput`                                                                                                                                                                                                                                                                                                                        |
| `cascader/`             | `Cascader` and `Cascader<Part>` for each of its 19 parts                                                                                                                                                                                                                                                                                                                                        |
| `image-cropper/`        | `ImageCropper`, `ImageCropperArea`, `ImageCropperGrid`, `ImageCropperHandle`, `ImageCropperImage`, `ImageCropperStatus`, `ImageCropperViewport`                                                                                                                                                                                                                                                 |
| `signature-pad/`        | `SignaturePad`, `SignaturePadClear`, `SignaturePadControl`, `SignaturePadGuide`, `SignaturePadRedo`, `SignaturePadStrokes`, `SignaturePadUndo`                                                                                                                                                                                                                                                  |
| `focus-trap/`           | `FocusTrap`                                                                                                                                                                                                                                                                                                                                                                                     |
| `meter-group/`          | `MeterGroup` and `MeterGroup<Part>` for each of its 7 parts                                                                                                                                                                                                                                                                                                                                     |
| `progress-group/`       | `ProgressGroup` and `ProgressGroup<Part>` for each of its 7 parts                                                                                                                                                                                                                                                                                                                               |
| `angle-slider/`         | `AngleSlider` and `AngleSlider<Part>` for each of its 6 parts                                                                                                                                                                                                                                                                                                                                   |
| `clipboard/`            | `Clipboard` and `Clipboard<Part>` for each of its 5 parts                                                                                                                                                                                                                                                                                                                                       |
| `qr-code/`              | `QrCode` and `QrCode<Part>` for each of its 4 parts                                                                                                                                                                                                                                                                                                                                             |
| `timer/`                | `Timer` and `Timer<Part>` for each of its 6 parts                                                                                                                                                                                                                                                                                                                                               |
| `floating-panel/`       | `FloatingPanel` and `FloatingPanel<Part>` for each of its 11 parts                                                                                                                                                                                                                                                                                                                              |
| `marquee/`              | `Marquee` and `Marquee<Part>` for each of its 3 parts                                                                                                                                                                                                                                                                                                                                           |
| `media-player/`         | `MediaPlayer` and `MediaPlayer<Part>` for each of its 21 parts                                                                                                                                                                                                                                                                                                                                  |
| `scheduler/`            | `Scheduler` and `Scheduler<Part>` for each of its 21 parts                                                                                                                                                                                                                                                                                                                                      |
| `mention-input/`        | `MentionInput` and `MentionInput<Part>` for each of its 13 parts                                                                                                                                                                                                                                                                                                                                |
| `segment-group/`        | `SegmentGroup` and `SegmentGroup<Part>` for each of its 2 parts                                                                                                                                                                                                                                                                                                                                 |
| `transfer-list/`        | `TransferList` and `TransferList<Part>` for each of its 11 parts, and `TransferListActions`                                                                                                                                                                                                                                                                                                     |
| `resizable/`            | `ResizableHandle`, `ResizablePanel`, `ResizablePanelGroup`                                                                                                                                                                                                                                                                                                                                      |
| `calendar/`             | `Calendar`, `CalendarContent` (the header and grids, shared by the range and the pickers), `CalendarDayButton` (shadcn base-vega's names on our Calendar)                                                                                                                                                                                                                                       |
| `range-calendar/`       | `RangeCalendar` (no shadcn item, Base UI ID as slug; `calendar/`'s content)                                                                                                                                                                                                                                                                                                                     |
| `date-picker/`          | `DatePicker` and `DatePicker<Part>` for each of its 11 other parts (no shadcn item, Base UI ID as slug; `popover/`'s popup, `calendar/`'s content)                                                                                                                                                                                                                                              |
| `date-range-picker/`    | `DateRangePicker` and `DateRangePicker<Part>` for each of its 12 other parts (no shadcn item; the date picker's styles)                                                                                                                                                                                                                                                                         |
| `month-calendar/`       | `MonthCalendar` and `MonthCalendar<Part>` for each of its 11 other parts, `MonthCalendarContent` (no shadcn item, Base UI ID as slug)                                                                                                                                                                                                                                                           |
| `month-range-calendar/` | `MonthRangeCalendar` (no shadcn item; `month-calendar/`'s content)                                                                                                                                                                                                                                                                                                                              |
| `year-calendar/`        | `YearCalendar` and `YearCalendar<Part>` for each of its 8 other parts, `YearCalendarContent` (no shadcn item, Base UI ID as slug)                                                                                                                                                                                                                                                               |
| `year-range-calendar/`  | `YearRangeCalendar` (no shadcn item; `year-calendar/`'s content)                                                                                                                                                                                                                                                                                                                                |
| `month-picker/`         | `MonthPicker` and `MonthPicker<Part>` for each of its 11 other parts (no shadcn item; `popover/`'s popup, `month-calendar/`'s content)                                                                                                                                                                                                                                                          |
| `month-range-picker/`   | `MonthRangePicker` and `MonthRangePicker<Part>` for each of its 12 other parts (no shadcn item; the month picker's styles)                                                                                                                                                                                                                                                                      |
| `year-picker/`          | `YearPicker` and `YearPicker<Part>` for each of its 11 other parts (no shadcn item; `popover/`'s popup, `year-calendar/`'s content)                                                                                                                                                                                                                                                             |
| `year-range-picker/`    | `YearRangePicker` and `YearRangePicker<Part>` for each of its 12 other parts (no shadcn item; the year picker's styles)                                                                                                                                                                                                                                                                         |
| `agent-avatar/`         | `AgentAvatar`, `AgentAvatarFace` (no shadcn item)                                                                                                                                                                                                                                                                                                                                               |
| `autocomplete/`         | `Autocomplete` and its 20 other parts (no shadcn item)                                                                                                                                                                                                                                                                                                                                          |
| `calendar-heatmap/`     | `CalendarHeatmap` and its 13 other parts (no shadcn item)                                                                                                                                                                                                                                                                                                                                       |
| `emoji-picker/`         | `EmojiPicker` and its 16 other parts (no shadcn item)                                                                                                                                                                                                                                                                                                                                           |
| `image-compare/`        | `ImageCompare`, `ImageCompareAfter`, `ImageCompareBefore`, `ImageCompareDivider`, `ImageCompareHandle` (no shadcn item)                                                                                                                                                                                                                                                                         |
| `infinite-scroll/`      | `InfiniteScroll`, `InfiniteScrollArticle`, `InfiniteScrollEnd`, `InfiniteScrollError`, `InfiniteScrollFeed`, `InfiniteScrollLoading`, `InfiniteScrollSentinel`, `InfiniteScrollTrigger` (no shadcn item)                                                                                                                                                                                        |
| `json-tree-view/`       | `JsonTreeView`, `JsonTreeViewCount`, `JsonTreeViewGroup`, `JsonTreeViewItem`, `JsonTreeViewItemContent`, `JsonTreeViewItemToggle`, `JsonTreeViewKey`, `JsonTreeViewValue` (no shadcn item)                                                                                                                                                                                                      |
| `lightbox/`             | `Lightbox` and its 21 other parts (no shadcn item)                                                                                                                                                                                                                                                                                                                                              |
| `overflow-list/`        | `OverflowList`, `OverflowListHiddenItems`, `OverflowListIndicator`, `OverflowListItem` (no shadcn item)                                                                                                                                                                                                                                                                                         |
| `phone-input/`          | `PhoneInput` and its 18 other parts (no shadcn item)                                                                                                                                                                                                                                                                                                                                            |
| `popconfirm/`           | `Popconfirm` and its 11 other parts (no shadcn item)                                                                                                                                                                                                                                                                                                                                            |
| `prompt-input/`         | `PromptInput`, `PromptInputInput`, `PromptInputSubmit` (no shadcn item)                                                                                                                                                                                                                                                                                                                         |
| `skip-nav-link/`        | `SkipNavLink` (no shadcn item)                                                                                                                                                                                                                                                                                                                                                                  |
| `spotlight/`            | `Spotlight` and its 17 other parts (no shadcn item)                                                                                                                                                                                                                                                                                                                                             |
| `time-picker/`          | `TimePicker` and its 15 other parts (no shadcn item)                                                                                                                                                                                                                                                                                                                                            |
| `time-range-picker/`    | `TimeRangePicker` and its 16 other parts (no shadcn item)                                                                                                                                                                                                                                                                                                                                       |
| `treegrid/`             | `Treegrid` and its 15 other parts (no shadcn item)                                                                                                                                                                                                                                                                                                                                              |

An SFC imports its part from `@hamur/ui-vue/<id>`, its classes from `../../styles/<name>.ts`
(a re-exported `cva` from `'.'`), `cn` from `../../styles/utils.ts` and sibling items
(`../button`, `../separator`, `../toggle`, `../input-group`, `../label`); `build-registry` rewrites
those imports for the app. It declares only the props it uses (`class`, `variant`, `size`,
`orientation`, `align`, `ratio`, `isActive`, `text`, `render`, `showCloseButton`, `spacing`, the
content's positioning props, Combobox's `showTrigger`/`showClear`/`showRemove`, Slider's
`value`/`defaultValue`); the rest falls through to the element or the Base UI part, so
`v-model:open`, `v-model:value` (Input, Radio Group, Checkbox Group, Toggle Group, Slider, Select,
Combobox, Number Field), `v-model:checked` (Checkbox, Switch), `v-model:pressed` (Toggle) and every
Base UI prop work unchanged. No item keeps a model of its own.

- `Badge`, `BreadcrumbLink`, `Item` and `ButtonGroupText` render through `useRender` of
  `@hamur/ui-vue/use-render`, called while the template renders
  (`<component :is="element()" />`); `state.slot` gives `data-slot`, `state.variant`/`size` give
  `data-variant`/`data-size`. They take `render` (a VNode or a function of props and state), as
  the Base UI parts do. Vue has no `merge-props` export, and none is needed: the SFC's attributes
  and its `class` are passed as `useRender`'s `props`, which `useRender` merges with core's
  `mergeProps` (handlers chained, classes joined).
- `PaginationLink` is a `Button` with `nativeButton: false` and `render` an `<a>` made with `h`,
  which takes the attributes (`href`, listeners), as React's `...props`. `isActive` defaults to
  `undefined`, not Vue's `false`, so `data-active` is absent unless set.
- `Table` binds its attributes to the `<table>` (`inheritAttrs: false`), not the scroll container.
- `Textarea` is a plain `<textarea>` as in React: it has no `v-model` (shadcn-vue's comes from
  `useVModel`, state of its own); use `:value` and `@input`.

Group 2a (BN-320), the form controls:

- `Select` and `Combobox` are SFCs around the Base UI root (as `Dialog`), so their props and models
  fall through. `SelectValue`, `ComboboxValue` and `ComboboxCollection` pass their slots to the
  Base UI part unchanged (`h(Part, attrs, slots)` in `<component :is>`): the part calls the
  default slot with the value or the item, and shows the placeholder or label only when there is
  no slot. `ComboboxValue` and `ComboboxCollection` render no element, so they have no
  `data-slot` (as `Dialog.vue`).
- `ComboboxList` passes its slots to the Base UI list: the default slot renders once, as
  children, and the `item` slot (`<ComboboxList><template #item="item">`) once for each filtered
  item, Base UI's function child. `ComboboxCollection v-slot="item"` and `v-for` work too.
- `ComboboxChips` exposes the chips element as `$el` (the Base UI part renders a fragment, so the
  component's own `$el` would not be the chips), and `useComboboxAnchor()` is a `shallowRef` for
  the chips element or a `ComboboxChips` instance: `<ComboboxChips ref="anchor">` with
  `<ComboboxContent :anchor="anchor">`, since Base UI reads a component instance as its element.
  `ComboboxClear.vue` is a file of the folder that `index.ts` does not export, as in shadcn.
- `ToggleGroup` provides its props as `'toggleGroup'` (shadcn-vue's key); `ToggleGroupItem`
  injects them for its classes.
- Icons are inline SVGs; where a Base UI part renders as one (`Select.Icon`), or as a `<span>`
  (the item indicators) or another item (`FieldLabel` as `Label`, Combobox's clear and chip
  remove buttons, its trigger inside `InputGroupButton`), the element is a VNode made with `h`.
- `NativeSelect` puts `class` on the wrapper and every other attribute on the `<select>`
  (`inheritAttrs: false`); it has no `v-model` (a plain element, as `Textarea`): `:value` with
  `@change`.
- `FieldError` passes a slot only when given one, so without it Base UI shows the validation
  message. `NumberFieldDecrement`/`Increment` show lucide's minus/plus as their slot's fallback.

Group 2b (BN-321), the overlays and menus:

- Each root (`AlertDialog`, `Sheet`, `Popover`, `Tooltip`, `HoverCard`, `DropdownMenu`,
  `ContextMenu`, `MenubarMenu`, the `…Sub` parts) renders no element, so it has no `data-slot`, as
  `Dialog.vue`; `TooltipProvider` neither, and it passes `delay` 0 as React's does. The roots hand
  their slot props on, and `v-model:open` and every Base UI prop fall through.
- A `…Content` part declares the positioning props with React's defaults and gives them to the
  positioner; every other attribute goes to the popup (`inheritAttrs: false`). Sheet's portal and
  overlay are written inside `SheetContent`, as they are not exported (base-vega and React too).
- `inset` defaults to `undefined`, not Vue's `false`, so `data-inset` is absent unless set (as
  Pagination's `isActive`). `ContextMenuSubContent`'s `class` defaults to `undefined` too: as in
  base-vega, a given `class` replaces its `shadow-lg`, and Vue would cast an absent `class` (whose
  type allows `false`) to `false`.
- Menubar's parts render `dropdown-menu`'s, so their `data-slot` replaces the dropdown one and
  their classes are merged after its; `inset` and `variant` fall through. `MenubarCheckboxItem` and
  `MenubarRadioItem` render the Base UI menu items directly, as React's.
- `AlertDialogCancel` is a Base UI close rendering the Button item (`h(Button, { variant, size })`,
  outline by default), so the Vue item also depends on `class-variance-authority` for its
  `VariantProps` types; `AlertDialogAction` is the Button item.
- `navigation-menu/index.ts` re-exports `navigationMenuTriggerStyle`; `NavigationMenuTrigger`
  writes React's space between its slot and the chevron (`{{ ' ' }}`). `NavigationMenu` renders
  `NavigationMenuPositioner` (portal, positioner, popup, viewport) after its slot.

Group 2c (BN-322), disclosure and display:

- `Accordion`, `Collapsible` and `Tabs` let `v-model:value` (Accordion, Tabs) and `v-model:open`
  (Collapsible) fall through to the Base UI root. Collapsible has no classes (as base-vega), so its
  SFCs declare no props and `class` falls through as given.
- `AccordionTrigger` renders the Base UI header and trigger with lucide's two chevrons inline
  (`aria-hidden`); `AccordionContent` gives `class` to the panel's inner `<div>`, as base-vega.
- `Tabs` passes `orientation` to the Base UI root as well as `data-orientation`, so the arrow keys
  follow it; `tabs/index.ts` re-exports `tabsListVariants`. `TabsContent`, `Progress` and `Meter`
  declare `value` (Base UI requires it, and Vue's types reject a required prop left to the
  attributes) and pass it on, as React does.
- `Progress` and `Meter` render their slot, then their own track and indicator. `ProgressValue`
  and `MeterValue` pass their slots to the Base UI part unchanged (`h(Part, attrs, slots)`, as
  `SelectValue`), so the default slot gets the formatted value and the value, and without one the
  part shows the formatted value.
- `ScrollArea` renders the viewport around its slot, a vertical `ScrollBar` and the corner; the
  scrollbar's file is `ScrollBar.vue`, shadcn-vue's and the React export's name, not
  `ScrollAreaScrollbar.vue` (`registry.ts` names it through `styleItem`'s `fileNames`).
- `ToolbarButton` and `ToolbarLink` take `variant`/`size` (ghost and link at `sm`) for the Button
  item's `buttonVariants`, so the Vue item depends on `class-variance-authority` for its
  `VariantProps` types. `ToolbarInput` is Base UI's toolbar input, which has no value model: `:value`
  with `@input`.

Group 2d (BN-323), the components shadcn takes from other libraries:

- `toast/index.ts` holds `toast`, a module-level `createToastManager()` (Base UI's store, not state
  of the item's own), and re-exports Base UI's `createToastManager` and `useToastManager`.
  `Toaster.vue` imports `toast` from `'.'` (as `Button.vue` imports `buttonVariants`) for its
  `toastManager` default; `limit` and `timeout` fall through to the provider. Its list is a
  component in the SFC's plain `<script>` that reads `useToastManager().toasts` while rendering
  (Base UI's `toasts` is a getter, so a copy taken in `setup` would not update), with the type
  icons made with `h`. `Toast` declares `toast` (required by Base UI) and passes it on.
  `ToastAction` and `ToastClose` render the Button item (`outline` `sm`, `ghost` `icon-sm`) and
  take `render` to replace it; without a slot the action shows the toast's
  `actionProps.children`, and the close button lucide's `X`. `registry.ts` lists `Toaster.vue`
  as toast's `toaster` part, named through `styleItem`'s `fileNames`.
- `Drawer` declares `modal`, `showSwipeHandle`, `snapPoints` and `swipeDirection` with React's
  defaults, passes them to the Base UI root and provides them as `'drawer'` (props only, as
  `ToggleGroup`); `DrawerContent` injects them for `data-swipe-axis`, `data-snap-points`,
  `data-modal` (written `String(modal)`, as React writes the value) and the overlay, with the
  root's defaults outside a `Drawer`. `DrawerContent` gives `class` and its other attributes to the
  popup (`inheritAttrs: false`). `v-model:open` and `v-model:snapPoint` fall through.
- Input OTP's files are `InputOTP*.vue` (shadcn-vue's and the React export's spelling, not
  `styleItem`'s `InputOtp*`), named through `fileNames`, whose key `input-otp` is the root. `InputOTP` declares `length` (required by Base UI) and passes it on;
  `v-model:value` falls through.
- `Command` is `Autocomplete.Root` with `inline`, `open` and `auto-highlight="always"`, and the
  `<div data-slot="command">` inside it; `items` and every other Autocomplete prop fall through.
  `CommandList` passes its slots to the Base UI list as `ComboboxList` does: React's function
  child is the `item` slot (`<template #item="group">`), called with each filtered item or group.
  `CommandGroup`'s `heading` is a string prop rendered as the group label. `CommandInput` gives
  `class` and its attributes to the Base UI input, not the wrapper. `CommandDialog` takes
  `title`, `description`, `class` and `showCloseButton`; the rest falls through to `Dialog`.

Group 2e (BN-324), Form and Sidebar:

- Form is Base UI's Form and Field, with no vee-validate and no zod. `Form`, `FormField` and
  `FormControl` declare no props: `errors`, `validationMode`, `@form-submit`, `name`,
  `validate` and the rest fall through to `Form`, `Field.Root` and `Field.Control`.
  React's `render={<FormItem />}` is `:render="h(FormItem)"`; the field's attributes reach the
  item's `<div>` as fallthrough, so its `data-slot` is `form-field`, as in React. `FormLabel`
  renders the Label item (`h(Label)`, as `FieldLabel`); `FormMessage` passes a slot only when
  given one, as `FieldError`, and has no `role` (React's has none).
- `SidebarProvider` is the Root of `@hamur/ui-vue/sidebar`: `side`, `collapsible` (`offcanvas` or
  `icon`), `open` and `v-model:open`. The context is an object of getters over the Root's state, so it
  holds no state; `useSidebar()` (re-exported by `index.ts`) returns it: read `sidebar.open` while
  rendering, not a destructured copy taken in `setup`.
- `Sidebar` is the headless Panel around the gap and the container, which takes the class. Under the
  Root's drawer query the Panel is the modal drawer itself, so there is no second copy of the
  content; `collapsible="none"` is the plain column.
- `SidebarMenuButton`'s `tooltip` is a string or a component rendered as the content (shadcn-vue's
  type), not React's object of `TooltipContent` props; the content is `hidden` unless the sidebar is
  collapsed on desktop.
- Tests: `test/vue/form.test.ts` and `sidebar.test.ts` mirror React's; 15 mutations of the
  sources, each seen failing. `registry.ts` lists the files under `styleItem`'s names (none
  differs), so the blank-app test installs and type-checks them.

Group 3 (BN-325 to BN-327), on pinned libraries as in React:

- Data Table (0.2.0) is `@hamur/ui-vue/data-table`, one SFC per part, with `DataTablePagination` on
  `@hamur/ui-vue/pagination` and `DataTableViewOptions` on the Dropdown Menu item. The app sorts,
  filters and pages its rows.
  `test/vue/data-table-app.test.ts` type-checks the emitted item with the payments example in its own
  app (`dist/app/vue-data-table`).
- Carousel is the headless Carousel of `@hamur/ui-vue/carousel` (decision 15 of
  `docs/design/log/carousel.md`), with no Embla. `Carousel` is the Root with `mouseDrag` on, shadcn's
  `opts` mapped onto its props (`align`, `loop`, `startIndex` as `defaultValue`, `slidesToScroll` as
  `slidesPerMove`, `axis` as `orientation`, `dragFree` as `snapType="proximity"`, `watchDrag` as
  `mouseDrag`), and every other Root prop (`autoplay`, `v-model:value`, …)
  passed through as an attribute. `plugins` is gone. The root emits `init-api` (shadcn-vue's event)
  once mounted with the API: the Root's actions (`scrollTo`, `next`, `previous`, `play`, `stop`) plus
  `value`, `pageCount` and `on`/`off` for `select` and `settle`; a hidden `Carousel.Value` hands it
  the model. `CarouselContent` is the Viewport (the scroller; its `class` is on it, as shadcn's
  `overflow-hidden` wrapper is gone), `CarouselItem` the Slide, `CarouselPrevious`/`CarouselNext` the
  headless buttons rendered as the Button item, and `CarouselAutoplayControl` is new. `useCarousel()`
  returns `api`, `orientation` (a getter), `scrollPrev` and `scrollNext`. The Previous and Next
  buttons are `aria-disabled` at the ends, not `disabled`, and keep focus. The registry entry has
  `parts: ['autoplay-control', 'content', 'item', 'next', 'previous']` and `dependencies.vue:
  ['@hamur/ui-vue', 'class-variance-authority']`; `test/vue/carousel-app.test.ts` type-checks
  the emitted item in `dist/app/vue-carousel`.
- Chart is on `@unovis/vue@1.7.1` with `@unovis/ts@1.7.1` (its peer), React's design:
  `ChartContainer` renders Unovis's `VisXYContainer` with auto margin off, the fixed margin (8,
  12, 24, 40) and the x domain `[-0.5, n - 0.5]`; marks take `:x="(_, i) => i"`.
  Unovis touches the DOM as it is evaluated, so `chart-unovis.client.ts` imports it with
  `import()` after mount: the root's `data-state` is `loading`, then `ready` or `failed` (the
  `onLoadError` prop, or `reportError` without one). Until it is `ready` (on the server too) each
  mark in the plot is the empty `div` Unovis renders for it, as its parts need their container. Its default slot
  holds the Unovis components, `ChartTooltip` and `ChartLegend`: the slot is split once per
  render, its `ChartLegend` nodes (fragments of `v-for`/`v-if` flattened) going after the plot
  and the rest into it, as React filters its children; a chart of two or more series with no
  `ChartLegend` gets the default one. `ChartTooltip` is Base UI's Tooltip with one
  `Tooltip.Trigger` per datum rendering a `Toolbar.Button` (`:render="h(ToolbarPrimitive.Button)"`,
  a new VNode per trigger: one VNode shared by several triggers breaks them) in a `Toolbar.Root`
  over the plot; its `payload` is the column. `ChartTooltip`'s and `ChartLegend`'s `content` is a
  VNode (`h(ChartTooltipContent, { indicator: 'line' })`, React's element, given the props as
  `cloneElement` does) or a component (`:content="ChartTooltipContent"`). A config `label` is a
  string or a component. `ChartStyle` writes the colours with `h('style', { innerHTML })`, since
  a template cannot hold a `<style>`. `ChartContainer.vue`'s plain `<script>` holds the context
  (`useChart`), the helpers and `ChartNodes`, a functional component that renders the VNodes or
  text it is given where it stands; `index.ts` exports React's six parts and `ChartConfig`. The
  root file is `ChartContainer.vue` (shadcn-vue's name), so the registry entry has `parts:
  ['legend', 'legend-content', 'style', 'tooltip', 'tooltip-content']`, `fileNames: { chart: {
  vue: 'ChartContainer' } }` and `dependencies.vue: ['@hamur/ui-core', '@hamur/ui-vue',
  '@unovis/vue@1.7.1', '@unovis/ts@1.7.1']`; `test/vue/chart-app.test.ts` type-checks the emitted item with a bar and a
  line chart in `dist/app/vue-chart`. The Base UI triggers' `payload` prop was typed `undefined`
  in `@hamur/ui-vue`, so vue-tsc rejected it; it is `unknown` since `[vue] Type the triggers'
  payload prop as unknown`.
- Chart's layout tests need a browser: `test/vue/chart.test.ts` also runs in Chromium with
  `vitest.vue-chromium.config.mts` (project `ui-vue-chromium`, Tailwind and the theme compiled
  in, `test/vue/chromium-setup.ts`), listed in the root `vitest.config.mts`:
  `bunx vitest run --project ui-vue-chromium`. In jsdom the test sets
  an inert `ResizeObserver` before Unovis loads, as Unovis's fallback (`@juggle/resize-observer`)
  throws on the first container destroyed after a task has run.

`rating/` and `rating-display/` (hamur's own Rating and RatingDisplay, no shadcn item, Base
UI IDs as slugs) declare only `class` and the prop Base UI requires (`RatingItem`'s `value`,
`RatingDisplay`'s `value`, `RatingDisplayItem`'s `index`); `v-model:value` and the rest fall
through. A star's default slot is lucide's Star twice, the filled copy cut at `--rating-item-fill`;
`RatingClear`'s is lucide's X, so the button keeps Base UI's `labels.clear` name. `RatingValue`
hands its slots to the Base UI part, which calls the default slot with the value and the preview.

`color-picker/`, `color-swatch/` and `color-swatch-picker/` (hamur's own, no shadcn item, Base
UI IDs as slugs) declare only `class`, the prop Base UI requires (`ColorPickerChannelSlider` and
`ColorPickerChannelInput`'s `channel`, `ColorSwatchPickerItem`'s `value`), `ColorPickerPositioner`'s
`sideOffset` (4) and the button parts' `variant` and `size`; `v-model:value`, `color` and the rest fall
through. `ColorPickerTrigger` puts an aria-hidden swatch before its slot, `ColorPickerClose` says
"Done" and `ColorPickerEyeDropper` shows lucide's Pipette by default, so the button keeps Base UI's
`labels.eyeDropper` name. `ColorPickerValue` hands its slots to the Base UI part, which calls the
default slot with the text and the color.

`tree/` and `tree-select/` (hamur's own Tree and TreeSelect, Base UI IDs as slugs) declare
only `class`, `TreeSelectTrigger`'s `size`, `TreeSelectPositioner`'s `sideOffset` (4) and
`TreeSelectClear`'s `variant` and `size`; `v-model:value`, `v-model:expanded`, `v-model:open` and
the rest fall through. The toggles' default slot is lucide's Chevron Right, the indicators' its Check
and Minus, `TreeSelectIcon`'s its Chevron Down (the trigger renders it after its slot) and
`TreeSelectClear`'s its X, with `aria-label="Clear"` while the slot is empty. `TreeSelectValue`
hands its slots to the Base UI part, which shows the placeholder or the item's text only without a
default slot.

`grid-list/` (hamur's own Grid List, Base UI ID as slug) declares only `class` and the
Item's required `value`; `v-model:value`, `@item-move`, an Item's `@action` and the rest fall
through. `GridListItemIndicator`'s default slot is lucide's Check and `GridListItemHandle`'s its
Grip Vertical.

`date-field/`, `time-field/`, `date-time-field/` and `listbox/` (hamur's own, Base UI ID as slug)
declare only `class`, the Segment's required `segment` and `ListboxItem`'s required `value`, and the
Clear's `variant` and `size`; `v-model:value` and the rest fall through. A field's Input renders every
segment, styled, in the locale's order unless its default slot is given; the Clear's slot is lucide's
X and the indicator's lucide's Check.

`stepper/` (hamur's own Stepper, Base UI ID as slug) declares only `class`, the required
`value` of `StepperItem` and `StepperPanel`, and the `variant` and `size` of `StepperPrevious`
(`outline`) and `StepperNext` (`default`); `v-model:value`, `@value-change` and the rest fall
through. `StepperIndicator`'s default slot, which receives the step's state, is the number with
lucide's Check and X; `StepperValue` hands its slots to the Base UI part, so a default slot is
called with `{ index, count, value, title }`.

`password-input/` (hamur's own Password Input, Base UI ID as slug) declares only `class` and
the `variant` (`ghost`) and `size` (`icon-xs`) of `PasswordInputToggle`; `v-model:visible`,
`v-model:value` and the rest fall through. `PasswordInputIndicator`'s default slot is lucide's Eye
and EyeOff, and `PasswordInputToggle`'s is the Indicator.
`masked-input/` (hamur's own Masked Input, Base UI ID as slug) declares only `class` and
the required `mask` of `MaskedInput`; `v-model:value` and the rest fall through. `MaskedInputGuide` hands its default slot to the
Base UI part only when one is given, so the slot receives `{ typed, remaining }` and without it the
part draws its two spans.
`currency-input/` (hamur's own Currency Input, Base UI ID as slug) declares only `class`
and the required `currency` of `CurrencyInput`; `v-model:value` and the rest fall through.
`CurrencyInputSymbol` hands its default slot to the Base UI part only when one is given, so the slot
receives `{ symbol, side }` and without it the part draws the currency text.
`textarea-autosize/` (hamur's own Textarea Autosize, Base UI ID as slug) declares only
`class`; `minRows`, `maxRows`, `v-model:value`, the `heightChange` emit and the rest fall through.
`week-calendar/` and `week-picker/` (hamur's own Week Calendar and Week Picker, Base UI IDs
as slugs) declare only `class`, the required `value` of `WeekCalendarRow`, `date` of
`WeekCalendarCell` and `weekday` of `WeekCalendarHeaderCell`, and the Positioner's `align` and
`sideOffset`; `v-model:value`, `v-model:open` and the rest fall through. `WeekCalendarGrid`,
`WeekCalendarHeading`, `WeekCalendarHeaderCell`, `WeekCalendarWeekNumber`, `WeekCalendarDay` and
`WeekPickerValue` hand their slots to the Base UI part only when given, so without them the part
draws its text.
`sortable-list/` (hamur's own Sortable List, Base UI ID as slug) declares only `class`, the
required `value` of `SortableListItem` and `to` of `SortableListMoveButton`; `v-model:value`, the
`item` slot of the List and the rest fall through or reach the Base UI part.
`tags-input/` and `tag-group/` (hamur's own Tags Input and Tag Group, Base UI IDs as slugs)
declare only `class`, the required `value` of each Tag and the `variant` and `size` of
`TagsInputTagRemove`, `TagsInputClear` and `TagGroupTagRemove` (`ghost`, `icon-xs`);
`v-model:value`, `@value-change`, `@remove` and the rest fall through. The remove buttons' and
Clear's slot is lucide's X; `TagGroupTagContent` draws lucide's Check before its slot; the TagText
parts hand their slots to the Base UI part, so without a default slot they write the tag's value.

`editable/` (hamur's own Editable, Base UI ID as slug) declares only `class` and the `variant`
and `size` of the three triggers (`ghost`, `icon-xs`); `v-model:value`, `v-model:editing`,
`@value-change`, `render` and the rest fall through. The triggers' slots are lucide's Pencil, Check
and X; `EditablePreview` hands its slots to the Base UI part, so without a default slot it writes the
value or the placeholder.

`search-field/` (hamur's own Search Field, Base UI ID as slug) declares only `class` and, on
`SearchFieldClear`, the `variant` and `size` of the button (`ghost`, `icon-xs`); `v-model:value`,
`@search`, `@value-change` and the rest fall through. The slots of `SearchFieldIcon` and
`SearchFieldClear` are lucide's Search and X.

`cascader/` (hamur's own Cascader, Base UI ID as slug) declares only `class`,
`CascaderTrigger`'s `size`, `CascaderPositioner`'s `sideOffset` (4), `CascaderClear`'s `variant` and
`size` and `CascaderColumn`'s required `column`; `v-model:value`, `v-model:open`,
`v-model:input-value` and the rest fall through. `CascaderValue`, `CascaderItemText`,
`CascaderColumns` and `CascaderColumn` hand their slots to the Base UI part as they are, so the
`#column` and `#item` slots render once per column and per item, and the Value and ItemText write
the path and the label without a default slot. The default slots of `CascaderIcon`,
`CascaderItemIcon` and `CascaderItemIndicator` are lucide's Chevron Down, Chevron Right, and Check
and Minus, `CascaderClear`'s its X with `aria-label="Clear"` while the slot is empty.
`image-cropper/` (hamur's own Image Cropper, Base UI ID as slug) declares only `class` and the `position` of `ImageCropperHandle`;
`v-model:value`, `v-model:zoom`, `v-model:rotation`, `v-model:flip`, `@value-change`, `@value-committed`,
`src` of `ImageCropperImage` and the rest fall through.
`signature-pad/` (hamur's own Signature Pad, Base UI ID as slug) declares only `class` and the
`variant` and `size` of `SignaturePadUndo`, `SignaturePadRedo` and `SignaturePadClear` (`ghost`,
`icon-xs`); `v-model:value`, `@value-change`, `actionsRef` and the rest fall through. The buttons'
slots are lucide's Undo 2, Redo 2 and Eraser.
`focus-trap/` (hamur's own Focus Trap, Base UI ID as slug) declares only `class`;
`v-model:active`, `@active-change` and the rest fall through.
`meter-group/` and `progress-group/` (hamur's own Meter Group and Progress Group, Base UI IDs
as slugs) declare only `class`, the required `value` of the root (`null` is indeterminate in
`ProgressGroup`) and the required `index` of the Indicator and the Item; the rest falls through. The
Value and ItemValue hand their slots to the Base UI part, as `MeterValue` does.
`angle-slider/` (hamur's own Angle Slider, Base UI ID as slug) declares only `class` and the
required `value` of the Marker; `v-model:value`, `@value-change` and the rest fall through. The Value
hands its slots to the Base UI part, as `MeterValue` does.
`clipboard/` (hamur's own Clipboard, Base UI ID as slug) declares only `class`, the required
`value` of `Clipboard` and the Trigger's `variant` and `size`; `@status-change` and the rest fall
through. `ClipboardValue` hands its slots to the Base UI part, as `MeterValue` does.
`qr-code/` (hamur's own QR Code, Base UI ID as slug) declares only `class`, the required
`value` of `QrCode` and the DownloadTrigger's `variant` and `size`; `error-correction`, `type`,
`file-name` and the rest fall through.
`timer/` (hamur's own Timer, Base UI ID as slug) declares only `class`, the required `action`
of `TimerTrigger` and `unit` of `TimerSegment` and `TimerSegmentLabel`, and the Trigger's `variant`
and `size`; `@value-change`, `@complete` and the rest fall through. `TimerValue`, `TimerSeparator`,
`TimerSegment` and `TimerSegmentLabel` hand their slots to the Base UI parts, as `MeterValue` does,
so the drawn time, the separator and the unit word show without a default slot.
`floating-panel/` (hamur's own Floating Panel, Base UI ID as slug) declares only `class`, the
required `position` of `FloatingPanelResizeHandle` and the `variant` and `size` of Minimize,
Maximize and Close; `v-model:open`, `v-model:position`, `v-model:size`, `v-model:stage` and the rest
fall through, and a default slot replaces the lucide icons.

`marquee/` (hamur's own Marquee, Base UI ID as slug) declares only `class` and the
PlayControl's `variant` and `size`; `v-model:playing`, `@loop-complete`, `@complete` and the rest
fall through. `MarqueeContent`'s default slot is called once per copy, so each copy owns its nodes.

`media-player/` (hamur's own Media Player, Base UI ID as slug) declares only `class`, the
`variant` and `size` of the six buttons and the SeekButton's `amount`, whose sign picks its icon;
`v-model:volume`, `v-model:muted`, `v-model:playbackRate`, `v-model:textTrack`, `@playing-change`
and the rest fall through. `MediaPlayerTime` and `MediaPlayerError` hand their slots to the Base UI
parts, so the time and the error's label show without a default slot, and a button's default slot
replaces its lucide icons.
`scheduler/` (hamur's own Scheduler, Base UI ID as slug) declares only `class`, the required
`event` of `SchedulerEvent`, `SchedulerMoveHandle` and `SchedulerResizeHandle` (and the latter's
`edge`), the `date` of `SchedulerAgendaDay`, the `date` and `count` of `SchedulerMoreButton` and the
`variant` and `size` of the navigation buttons; `v-model:view`, `v-model:date`, `v-model:value`,
`@event-change`, `@action` and the rest fall through. `SchedulerGrid`'s and `SchedulerAgenda`'s
default slots receive the model to map; the Heading, HeaderCell, RowHeader, AgendaHeading and
TodayButton pass a default slot on only when one is given, so the Base UI parts keep their text.

`mention-input/` (hamur's own Mention Input, Base UI ID as slug) declares only `class` and
the Positioner's `sideOffset`; `v-model:value`, `trigger`, `items`, `@item-insert` and the rest fall
through. `MentionInputList` and `MentionInputCollection` hand their slots to the Base UI parts as
they are, so the List's `item` slot and the Collection's default slot receive each matching item.

`segment-group/` (hamur's own Segment Group, Base UI ID as slug) declares only `class` and the
required `value` of `SegmentGroupItem`; `v-model:value`, `orientation` and the rest fall through.

`transfer-list/` (hamur's own Transfer List, Base UI ID as slug) declares only `class`, the
required `items` of `TransferList`, `value` of `TransferListItem` and `action` of
`TransferListAction`, and the Action's `variant` and `size`; `v-model:value`, `v-model:selection`
and the rest fall through. `TransferListList` hands its slots to the Base UI part as they are: the
`item` slot (`<template #item="item">`) renders once per shown item, as Combobox's List does.

`tour/` (hamur's own Tour, Base UI ID as slug) declares only `class`, the required `steps` of
`Tour` and the `variant` and `size` of `TourPrevious`, `TourNext`, `TourSkip` and `TourClose`;
`v-model:open`, `v-model:step` and the rest fall through, and `Tour`'s default slot receives the
shown step. The Progress and the four buttons hand their slots to the Base UI part, so without a
default slot they write their label.

`attachment/` is shadcn's item. `file-upload/` (hamur's own File Upload, Base UI ID as slug)
declares only `class`, `FileUploadItem`'s `file` and the button parts' `variant` and `size`;
`v-model:value` and the rest fall through. `FileUploadList`, `FileUploadItemName`,
`FileUploadItemSize` and `FileUploadItemError` hand their slots to the Base UI part as they are
(the List calls its `item` slot once per file, the others show the file's name, size or errors
without a default slot, which a template's `<slot />` would always pass).

`resizable/` (shadcn's item on the Splitter) declares only `class` and `ResizableHandle`'s
`withHandle`; `v-model:value` and the rest fall through to the Splitter.

`calendar/`, `range-calendar/`, `date-picker/` and `date-range-picker/` declare only `class` and what
their content needs: `Calendar` and `RangeCalendar` take `visibleMonths`, `buttonVariant` and
`showOutsideDays` (the first is also passed to the Root), the pickers' `Calendar` part takes `months`
beside them, `DatePickerSegment` its `segment` and `DatePickerPreset` its `value`; `v-model:value`
and the rest fall through. A default slot replaces the content, the Input's slot receives
`segments`, and `CalendarDayButton` forwards its slot to the Day only when it is given one.
`Calendar` and `RangeCalendar` also declare `views`, passed to the Root, and draw the caption and the
month and year grids when it is given. `month-calendar/`, `year-calendar/`, their range items, the
month and year fields and pickers (decision 70) follow the same rules: `MonthCalendar` takes
`visibleYears` and `buttonVariant`, the pickers' `Calendar` part takes `years` (month) or nothing
more (year), and the Heading, Month and Year forward their slot to the Base UI part only when one is
given, so without it the part draws its own text.

Tests: `test/vue` (`bunx vitest run --project ui-vue`); `test/vue/parts.ts` (`itRendersParts`)
checks a part's tag, `data-slot`, classes and `class` merge; `registry-app.test.ts` installs every Vue item
of `registry.ts` into a blank app and type-checks it with `vue-tsc`.
