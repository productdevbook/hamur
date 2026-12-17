/** The previews of `/ui/create`: the registry's React components on a bakery's cards. */
import metadata from '@hamur/phone-data'
import { VisAxis, VisGroupedBar } from '@unovis/react'
import { Fragment, memo, useState, type ReactNode } from 'react'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@hamur/ui/react/accordion'
import { AgentAvatar, AgentAvatarFace } from '@hamur/ui/react/agent-avatar'
import { Alert, AlertDescription, AlertTitle } from '@hamur/ui/react/alert'
import {
  AngleSlider,
  AngleSliderControl,
  AngleSliderIndicator,
  AngleSliderLabel,
  AngleSliderMarker,
  AngleSliderThumb,
  AngleSliderValue,
} from '@hamur/ui/react/angle-slider'
import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
} from '@hamur/ui/react/attachment'
import { Avatar, AvatarFallback, AvatarGroup } from '@hamur/ui/react/avatar'
import { Badge } from '@hamur/ui/react/badge'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@hamur/ui/react/breadcrumb'
import { Button } from '@hamur/ui/react/button'
import { ButtonGroup } from '@hamur/ui/react/button-group'
import { Calendar } from '@hamur/ui/react/calendar'
import {
  CalendarHeatmap,
  CalendarHeatmapCaption,
  CalendarHeatmapCell,
  CalendarHeatmapCornerCell,
  CalendarHeatmapGrid,
  CalendarHeatmapGridBody,
  CalendarHeatmapGridHeader,
  CalendarHeatmapGridRow,
  CalendarHeatmapMonthHeader,
  CalendarHeatmapViewport,
  CalendarHeatmapWeekdayHeader,
} from '@hamur/ui/react/calendar-heatmap'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@hamur/ui/react/card'
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@hamur/ui/react/chart'
import { Checkbox } from '@hamur/ui/react/checkbox'
import {
  ColorPicker,
  ColorPickerArea,
  ColorPickerAreaThumb,
  ColorPickerChannelSlider,
  ColorPickerChannelSliderThumb,
  ColorPickerInput,
  ColorPickerSwatch,
} from '@hamur/ui/react/color-picker'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from '@hamur/ui/react/command'
import {
  DataTable,
  DataTableBody,
  DataTableCell,
  DataTableColumnHeader,
  DataTableHeader,
  DataTableRow,
  DataTableRowCheckbox,
  DataTableRowHeader,
  DataTableSelectAllCheckbox,
} from '@hamur/ui/react/data-table'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from '@hamur/ui/react/dropdown-menu'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@hamur/ui/react/empty'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@hamur/ui/react/field'
import { FileUpload, FileUploadDropzone } from '@hamur/ui/react/file-upload'
import { Input } from '@hamur/ui/react/input'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from '@hamur/ui/react/input-group'
import { InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot } from '@hamur/ui/react/input-otp'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from '@hamur/ui/react/item'
import { Kbd, KbdGroup } from '@hamur/ui/react/kbd'
import { Label } from '@hamur/ui/react/label'
import {
  MeterGroup,
  MeterGroupIndicator,
  MeterGroupItem,
  MeterGroupItemLabel,
  MeterGroupItemValue,
  MeterGroupLabel,
  MeterGroupTrack,
  MeterGroupValue,
} from '@hamur/ui/react/meter-group'
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@hamur/ui/react/pagination'
import {
  PasswordInput,
  PasswordInputInput,
  PasswordInputToggle,
} from '@hamur/ui/react/password-input'
import {
  PhoneInput,
  PhoneInputCallingCode,
  PhoneInputEmpty,
  PhoneInputFlag,
  PhoneInputIcon,
  PhoneInputInput,
  PhoneInputItem,
  PhoneInputItemIndicator,
  PhoneInputList,
  PhoneInputPopup,
  PhoneInputPortal,
  PhoneInputPositioner,
  PhoneInputSearch,
  PhoneInputTrigger,
} from '@hamur/ui/react/phone-input'
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '@hamur/ui/react/popover'
import { PromptInput, PromptInputInput, PromptInputSubmit } from '@hamur/ui/react/prompt-input'
import { RadioGroup, RadioGroupItem } from '@hamur/ui/react/radio-group'
import { Rating, RatingItem, RatingValue } from '@hamur/ui/react/rating'
import {
  SegmentGroup,
  SegmentGroupIndicator,
  SegmentGroupItem,
} from '@hamur/ui/react/segment-group'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@hamur/ui/react/select'
import {
  SignaturePad,
  SignaturePadClear,
  SignaturePadControl,
  SignaturePadGuide,
  SignaturePadStrokes,
  SignaturePadUndo,
} from '@hamur/ui/react/signature-pad'
import { Slider } from '@hamur/ui/react/slider'
import {
  Stepper,
  StepperIndicator,
  StepperItem,
  StepperList,
  StepperNext,
  StepperPanel,
  StepperPrevious,
  StepperSeparator,
  StepperTitle,
  StepperTrigger,
} from '@hamur/ui/react/stepper'
import { Switch } from '@hamur/ui/react/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@hamur/ui/react/tabs'
import {
  TagsInput,
  TagsInputInput,
  TagsInputList,
  TagsInputTag,
  TagsInputTagContent,
  TagsInputTagRemove,
  TagsInputTagText,
} from '@hamur/ui/react/tags-input'
import { Textarea } from '@hamur/ui/react/textarea'
import { Timer, TimerLabel, TimerTrigger, TimerValue } from '@hamur/ui/react/timer'
import { Toaster, toast } from '@hamur/ui/react/toast'
import { ToggleGroup, ToggleGroupItem } from '@hamur/ui/react/toggle-group'
import {
  Tree,
  TreeGroup,
  TreeItem,
  TreeItemContent,
  TreeItemText,
  TreeItemToggle,
} from '@hamur/ui/react/tree'
import type { IconName } from '../../../../packages/ui/icons/sets.ts'
import { Icon } from './icons'

type Bar = { name: string; baked: number; ordered: number }
const bar = ([name, baked, ordered]: [string, number, number]): Bar => ({ name, baked, ordered })
const SPANS: Record<string, Bar[]> = {
  week: (
    [
      ['Mon', 42, 18],
      ['Tue', 48, 22],
      ['Wed', 45, 30],
      ['Thu', 61, 26],
      ['Fri', 78, 41],
      ['Sat', 96, 52],
    ] as [string, number, number][]
  ).map(bar),
  half: (
    [
      ['Jul', 58, 20],
      ['Aug', 49, 24],
      ['Sep', 66, 31],
      ['Oct', 74, 38],
      ['Nov', 81, 45],
      ['Dec', 94, 56],
    ] as [string, number, number][]
  ).map(bar),
}
const ordersConfig = {
  baked: { label: 'Baked', color: 'var(--chart-2)' },
  ordered: { label: 'Ordered', color: 'var(--chart-4)' },
}

function Orders() {
  const [span, setSpan] = useState('week')
  const data = SPANS[span]
  return (
    <Card>
      <CardHeader>
        <CardTitle>Loaves</CardTitle>
        <CardDescription>Baked and ordered</CardDescription>
        <CardAction>
          <SegmentGroup
            aria-label="Span"
            value={span}
            onValueChange={(value) => setSpan(String(value))}
          >
            <SegmentGroupIndicator />
            <SegmentGroupItem value="week">Week</SegmentGroupItem>
            <SegmentGroupItem value="half">Half year</SegmentGroupItem>
          </SegmentGroup>
        </CardAction>
      </CardHeader>
      <CardContent>
        <ChartContainer config={ordersConfig} data={data} index="name" className="h-44 w-full">
          <VisGroupedBar
            x={(_: Bar, i: number) => i}
            y={[(d: Bar) => d.baked, (d: Bar) => d.ordered]}
            color={['var(--color-baked)', 'var(--color-ordered)']}
          />
          <VisAxis
            type="x"
            tickValues={data.map((_, i) => i)}
            tickFormat={(i: number | Date) => data[Number(i)]?.name ?? ''}
          />
          <ChartTooltip content={<ChartTooltipContent indicator="dashed" />} />
        </ChartContainer>
      </CardContent>
    </Card>
  )
}

function Dough() {
  const [flour, setFlour] = useState('1000')
  const [water, setWater] = useState(72)
  const [salt, setSalt] = useState(2)
  const grams = Number(flour) || 0
  const rows = [
    ['Water', Math.round((grams * water) / 100)],
    ['Salt', Math.round((grams * salt) / 100)],
    ['Dough', grams + Math.round((grams * (water + salt)) / 100)],
  ]
  const first = (value: number | readonly number[]) =>
    Array.isArray(value) ? value[0] : Number(value)
  return (
    <Card>
      <CardHeader>
        <CardTitle>Dough calculator</CardTitle>
        <CardDescription>Everything as a share of the flour</CardDescription>
      </CardHeader>
      <CardContent>
        <FieldGroup>
          <Field>
            <FieldLabel>Flour, in grams</FieldLabel>
            <Input
              inputMode="numeric"
              value={flour}
              onChange={(event) => setFlour(event.currentTarget.value.replace(/\D/g, ''))}
            />
          </Field>
          <div className="grid gap-3">
            <div className="flex justify-between text-sm">
              <span className="font-medium">Hydration</span>
              <span className="text-muted-foreground">{water}%</span>
            </div>
            <Slider
              aria-label="Hydration"
              value={[water]}
              min={55}
              max={90}
              onValueChange={(value) => setWater(first(value))}
            />
          </div>
          <div className="grid gap-3">
            <div className="flex justify-between text-sm">
              <span className="font-medium">Salt</span>
              <span className="text-muted-foreground">{salt}%</span>
            </div>
            <Slider
              aria-label="Salt"
              value={[salt]}
              min={1}
              max={3}
              step={0.1}
              onValueChange={(value) => setSalt(first(value))}
            />
          </div>
        </FieldGroup>
      </CardContent>
      <CardFooter className="flex-col items-stretch gap-3">
        <dl className="grid grid-cols-3 gap-2 text-sm">
          {rows.map(([name, value]) => (
            <div key={name} className="rounded-md bg-muted p-3">
              <dt className="text-muted-foreground">{name}</dt>
              <dd className="font-medium tabular-nums">{value} g</dd>
            </div>
          ))}
        </dl>
        <Button>Save the recipe</Button>
      </CardFooter>
    </Card>
  )
}

const MENU: [icon: IconName, label: string, keys?: string][] = [
  ['pencil', 'Edit the order', '⌘E'],
  ['copy', 'Duplicate', '⌘D'],
  ['mail', 'Send the receipt'],
  ['trash-2', 'Cancel the order'],
]

/** The menu as it opens, and a still of its surface and highlight on colored ground. */
function Menus() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Order 1042</CardTitle>
        <CardDescription>Two country loaves, one rye</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div
          aria-hidden="true"
          className="flex justify-center rounded-lg bg-[linear-gradient(120deg,var(--chart-1),var(--chart-3),var(--chart-5))] p-5"
        >
          <div
            data-slot="dropdown-menu-content"
            className="w-56 rounded-md bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10"
          >
            {MENU.map(([icon, label, keys], at) => (
              <div
                key={label}
                className={`flex items-center gap-2 rounded-sm px-2 py-1.5 text-sm ${
                  at === 1 ? 'bg-accent text-accent-foreground' : ''
                }`}
              >
                <Icon name={icon} className="size-4 opacity-70" />
                {label}
                {keys && <span className="ms-auto text-xs opacity-70">{keys}</span>}
              </div>
            ))}
          </div>
        </div>
        <div className="flex gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" className="flex-1" />}>
              Open the menu
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56" align="start">
              <DropdownMenuGroup>
                {MENU.slice(0, 3).map(([icon, label, keys]) => (
                  <DropdownMenuItem key={label}>
                    <Icon name={icon} />
                    {label}
                    {keys && <DropdownMenuShortcut>{keys}</DropdownMenuShortcut>}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive">
                <Icon name="trash-2" />
                Cancel the order
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Popover>
            <PopoverTrigger render={<Button variant="outline" className="flex-1" />}>
              Add a note
            </PopoverTrigger>
            <PopoverContent>
              <PopoverHeader>
                <PopoverTitle>Note for the baker</PopoverTitle>
                <PopoverDescription>It prints on the ticket.</PopoverDescription>
              </PopoverHeader>
              <Textarea aria-label="Note" placeholder="Sliced, please" />
            </PopoverContent>
          </Popover>
        </div>
      </CardContent>
    </Card>
  )
}

function Pickup() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Pick a pickup time</CardTitle>
        <CardDescription>The oven opens at seven</CardDescription>
      </CardHeader>
      <CardContent className="grid justify-items-center gap-4">
        <Calendar aria-label="Pickup day" className="rounded-lg border" />
        <ToggleGroup variant="outline" size="sm" defaultValue={['08:30']} aria-label="Time">
          {['07:30', '08:30', '09:30', '11:00'].map((time) => (
            <ToggleGroupItem key={time} value={time}>
              {time}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </CardContent>
      <CardFooter>
        <Button className="w-full">Book the pickup</Button>
      </CardFooter>
    </Card>
  )
}

const BATCHES = [
  ['Country loaf', 'In the oven', '24', 'default'],
  ['Seeded rye', 'Proofing', '12', 'secondary'],
  ['Simit', 'Ready', '60', 'outline'],
  ['Focaccia', 'Burnt', '2', 'destructive'],
] as const

function Batches() {
  const [selected, setSelected] = useState<string[]>(['Seeded rye'])
  return (
    <Card>
      <CardHeader>
        <CardTitle>Today's batches</CardTitle>
        <CardDescription>{selected.length} selected</CardDescription>
      </CardHeader>
      <CardContent>
        <DataTable selectable multiple value={selected} onValueChange={setSelected}>
          <DataTableHeader>
            <DataTableRow>
              <DataTableColumnHeader className="w-8">
                <DataTableSelectAllCheckbox />
              </DataTableColumnHeader>
              <DataTableColumnHeader>Bread</DataTableColumnHeader>
              <DataTableColumnHeader>Status</DataTableColumnHeader>
              <DataTableColumnHeader className="text-end">Count</DataTableColumnHeader>
            </DataTableRow>
          </DataTableHeader>
          <DataTableBody>
            {BATCHES.map(([bread, status, count, variant]) => (
              <DataTableRow key={bread} value={bread}>
                <DataTableCell>
                  <DataTableRowCheckbox />
                </DataTableCell>
                <DataTableRowHeader>{bread}</DataTableRowHeader>
                <DataTableCell>
                  <Badge variant={variant}>{status}</Badge>
                </DataTableCell>
                <DataTableCell className="text-end tabular-nums">{count}</DataTableCell>
              </DataTableRow>
            ))}
          </DataTableBody>
        </DataTable>
      </CardContent>
    </Card>
  )
}

function Chat() {
  const [sent, setSent] = useState(['Why is my crumb so tight?'])
  return (
    <Card>
      <CardHeader className="flex items-center gap-3">
        <AgentAvatar state="idle" name="Baker" announce={false} className="size-10">
          <AgentAvatarFace />
        </AgentAvatar>
        <div>
          <CardTitle>Ask the baker</CardTitle>
          <CardDescription>Answers from our recipe book</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="grid gap-3 text-sm">
        {sent.map((text, at) => (
          <p
            key={at}
            className="ms-auto max-w-4/5 rounded-lg bg-primary px-3 py-2 text-primary-foreground"
          >
            {text}
          </p>
        ))}
        <p className="me-auto max-w-4/5 rounded-lg bg-muted px-3 py-2">
          Most likely it is under-proofed. Give it another hour and try the poke test.
        </p>
        <PromptInput
          submitAction={async (message: { text: string }) =>
            setSent((list) => [...list, message.text].slice(-2))
          }
        >
          <PromptInputInput aria-label="Message" placeholder="Ask about dough" />
          <PromptInputSubmit />
        </PromptInput>
      </CardContent>
    </Card>
  )
}

const ZONES = ['Harbor', 'Old town', 'North bank'].map((label) => ({ label, value: label }))
const COUNTRIES = ['DK', 'TR', 'US', 'GB', 'DE', 'FR', 'ES', 'IT', 'JP', 'BR', 'IN', 'AU']
const countryNames = new Intl.DisplayNames('en', { type: 'region' })

function Address() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Delivery address</CardTitle>
        <CardDescription>We ride out twice a day</CardDescription>
      </CardHeader>
      <CardContent>
        <FieldGroup>
          <Field>
            <FieldLabel>Name</FieldLabel>
            <Input defaultValue="Mira Lund" />
          </Field>
          <Field>
            <FieldLabel>Street</FieldLabel>
            <Input defaultValue="14 Mill Lane" />
            <FieldDescription>Add the floor if there is one.</FieldDescription>
          </Field>
          <Field>
            <FieldLabel>Zone</FieldLabel>
            <Select items={ZONES} defaultValue="Harbor">
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {ZONES.map((zone) => (
                    <SelectItem key={zone.value} value={zone.value}>
                      {zone.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
          <div className="grid grid-cols-1 gap-3">
            <Label htmlFor="uc-phone">Phone</Label>
            <PhoneInput metadata={metadata} countries={COUNTRIES} defaultCountry="DK" locale="en">
              <PhoneInputTrigger aria-label="Country">
                <PhoneInputFlag />
                <PhoneInputCallingCode />
                <PhoneInputIcon />
              </PhoneInputTrigger>
              <PhoneInputInput id="uc-phone" />
              <PhoneInputPortal>
                <PhoneInputPositioner align="start">
                  <PhoneInputPopup>
                    <PhoneInputSearch
                      aria-label="Search countries"
                      placeholder="Search countries"
                    />
                    <PhoneInputEmpty>No country found.</PhoneInputEmpty>
                    <PhoneInputList>
                      {(region: string) => (
                        <PhoneInputItem key={region} value={region}>
                          <PhoneInputFlag />
                          <span className="truncate">{countryNames.of(region)}</span>
                          <PhoneInputCallingCode className="ms-auto" />
                          <PhoneInputItemIndicator />
                        </PhoneInputItem>
                      )}
                    </PhoneInputList>
                  </PhoneInputPopup>
                </PhoneInputPositioner>
              </PhoneInputPortal>
            </PhoneInput>
          </div>
        </FieldGroup>
      </CardContent>
      <CardFooter className="gap-2">
        <Button>Save the address</Button>
        <Button variant="ghost">Cancel</Button>
      </CardFooter>
    </Card>
  )
}

function Sign() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Sign for the delivery</CardTitle>
        <CardDescription>Six crates of flour</CardDescription>
      </CardHeader>
      <CardContent>
        <SignaturePad aria-label="Signature">
          <SignaturePadControl>
            <SignaturePadGuide>×</SignaturePadGuide>
            <SignaturePadStrokes />
          </SignaturePadControl>
          <SignaturePadUndo />
          <SignaturePadClear />
        </SignaturePad>
      </CardContent>
    </Card>
  )
}

const STEPS = [
  ['mix', 'Mix', 'Flour, water and starter, until no dry spots are left.'],
  ['rise', 'Rise', 'Four hours at 25 °C, folded every thirty minutes.'],
  ['bake', 'Bake', 'Forty minutes at 240 °C, the first half with steam.'],
]

function Steps() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Saturday's bake</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-5">
        <Stepper defaultValue="rise">
          <StepperList aria-label="Bake">
            {STEPS.map(([value, title], at) => (
              <StepperItem key={value} value={value}>
                <StepperTrigger>
                  <StepperIndicator />
                  <StepperTitle>{title}</StepperTitle>
                </StepperTrigger>
                {at < STEPS.length - 1 ? <StepperSeparator /> : null}
              </StepperItem>
            ))}
          </StepperList>
          {STEPS.map(([value, , text]) => (
            <StepperPanel key={value} value={value}>
              {text}
            </StepperPanel>
          ))}
          <div className="flex justify-between">
            <StepperPrevious>Back</StepperPrevious>
            <StepperNext>Next</StepperNext>
          </div>
        </Stepper>
        <Timer duration={1_800_000}>
          <TimerLabel>Until the next fold</TimerLabel>
          <TimerValue />
          <TimerTrigger action="toggle" />
          <TimerTrigger action="reset" />
        </Timer>
      </CardContent>
    </Card>
  )
}

const NOTICES = [
  ['New orders', 'As soon as one comes in', true],
  ['Proofing done', 'When a timer ends', true],
  ['Weekly summary', 'Monday morning', false],
] as const

function Notify() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Notifications</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-2">
        {NOTICES.map(([title, text, on]) => (
          <Item key={title} variant="outline" size="sm">
            <ItemContent>
              <ItemTitle>{title}</ItemTitle>
              <ItemDescription>{text}</ItemDescription>
            </ItemContent>
            <ItemActions>
              <Switch aria-label={title} defaultChecked={on} />
            </ItemActions>
          </Item>
        ))}
      </CardContent>
    </Card>
  )
}

function Upload() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Recipe photos</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        <FileUpload multiple accept="image/*" maxFiles={5}>
          <FileUploadDropzone>Drop up to five photos here or click to browse</FileUploadDropzone>
        </FileUpload>
        {[
          ['crumb.jpg', '2.1 MB', undefined],
          ['crust.jpg', 'Uploading, 4.8 MB', 'uploading'],
        ].map(([name, text, state]) => (
          <Attachment key={name} state={state as 'uploading' | undefined}>
            <AttachmentMedia>
              <Icon name="file" />
            </AttachmentMedia>
            <AttachmentContent>
              <AttachmentTitle>{name}</AttachmentTitle>
              <AttachmentDescription>{text}</AttachmentDescription>
            </AttachmentContent>
            <AttachmentActions>
              <AttachmentAction aria-label={`Remove ${name}`}>
                <Icon name="x" />
              </AttachmentAction>
            </AttachmentActions>
          </Attachment>
        ))}
      </CardContent>
    </Card>
  )
}

function Review() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>How was the bread?</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        <Rating aria-label="Rating" defaultValue={4}>
          {[1, 2, 3, 4, 5].map((star) => (
            <RatingItem key={star} value={star} />
          ))}
          <RatingValue />
        </Rating>
        <div className="grid gap-3">
          <Label htmlFor="uc-review">Anything to change?</Label>
          <Textarea id="uc-review" placeholder="A little more salt" />
        </div>
      </CardContent>
      <CardFooter>
        <Button variant="secondary" className="w-full">
          Send the review
        </Button>
      </CardFooter>
    </Card>
  )
}

const Slots = () => (
  <InputOTPGroup>
    <InputOTPSlot />
    <InputOTPSlot />
    <InputOTPSlot />
  </InputOTPGroup>
)

function Otp() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Check your phone</CardTitle>
        <CardDescription>We sent six digits to the number you gave</CardDescription>
      </CardHeader>
      <CardContent className="grid justify-items-start gap-4">
        <InputOTP length={6} aria-label="One-time code" defaultValue="419">
          <Slots />
          <InputOTPSeparator />
          <Slots />
        </InputOTP>
        <Button>Confirm</Button>
      </CardContent>
    </Card>
  )
}

const TEAM = [
  ['Mira Lund', 'ML', 'Head baker', 'On shift'],
  ['Deniz Ak', 'DA', 'Pastry', 'On shift'],
  ['Theo Brandt', 'TB', 'Deliveries', 'Off'],
]

function Team() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>The team</CardTitle>
        <CardDescription>Six people, two ovens</CardDescription>
        <CardAction>
          <AvatarGroup>
            {TEAM.map(([name, initials]) => (
              <Avatar key={name}>
                <AvatarFallback>{initials}</AvatarFallback>
              </Avatar>
            ))}
          </AvatarGroup>
        </CardAction>
      </CardHeader>
      <CardContent className="grid gap-1">
        {TEAM.map(([name, initials, job, state]) => (
          <Item key={name} size="sm" className="px-0">
            <ItemMedia>
              <Avatar>
                <AvatarFallback>{initials}</AvatarFallback>
              </Avatar>
            </ItemMedia>
            <ItemContent>
              <ItemTitle>{name}</ItemTitle>
              <ItemDescription>{job}</ItemDescription>
            </ItemContent>
            <ItemActions>
              <Badge variant={state === 'Off' ? 'outline' : 'secondary'}>{state}</Badge>
            </ItemActions>
          </Item>
        ))}
      </CardContent>
    </Card>
  )
}

function Type() {
  return (
    <Card>
      <CardContent className="grid gap-3">
        <h2 className="text-3xl font-semibold tracking-tight">Good bread takes a day</h2>
        <h3 className="text-xl font-semibold tracking-tight">Most of it is waiting</h3>
        <p className="leading-7">
          Flour, water and salt, a starter that is fed every morning, and nothing in a hurry. The
          long rise gives the crumb its holes and the crust its color.
        </p>
        <blockquote className="border-s-2 ps-4 italic">
          The dough tells you when it is ready.
        </blockquote>
        <p className="text-sm text-muted-foreground">Baked since 1998, 0123456789</p>
      </CardContent>
    </Card>
  )
}

const SWATCHES = [
  ['Background', 'bg-background'],
  ['Card', 'bg-card'],
  ['Muted', 'bg-muted'],
  ['Primary', 'bg-primary'],
  ['Secondary', 'bg-secondary'],
  ['Border', 'bg-border'],
  ['Destructive', 'bg-destructive'],
  ['Chart 1', 'bg-chart-1'],
  ['Chart 2', 'bg-chart-2'],
  ['Chart 3', 'bg-chart-3'],
  ['Chart 4', 'bg-chart-4'],
  ['Chart 5', 'bg-chart-5'],
]

function Colors() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Colors</CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-4 gap-3 text-xs text-muted-foreground">
        {SWATCHES.map(([name, color]) => (
          <div key={name} className="grid gap-1.5">
            <div className={`h-10 rounded-md border ${color}`} />
            {name}
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

function Buttons() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Buttons and badges</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="flex flex-wrap gap-2">
          <Button>Bake</Button>
          <Button variant="secondary">Proof</Button>
          <Button variant="outline">Shape</Button>
          <Button variant="ghost">Rest</Button>
          <Button variant="destructive">Throw out</Button>
          <Button variant="link">Recipe</Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm">Small</Button>
          <Button>
            <Icon name="plus" />
            New loaf
          </Button>
          <Button size="lg">Large</Button>
          <Button size="icon" variant="outline" aria-label="Search">
            <Icon name="search" />
          </Button>
        </div>
        <ButtonGroup>
          <Button variant="outline">Archive</Button>
          <Button variant="outline">Print</Button>
          <Button variant="outline" size="icon" aria-label="More">
            <Icon name="ellipsis" />
          </Button>
        </ButtonGroup>
        <div className="flex flex-wrap gap-2">
          <Badge>Fresh</Badge>
          <Badge variant="secondary">Yesterday's</Badge>
          <Badge variant="outline">Frozen</Badge>
          <Badge variant="destructive">Sold out</Badge>
        </div>
      </CardContent>
    </Card>
  )
}

const ICON_NAMES: IconName[] = [
  'search',
  'user',
  'bell',
  'mail',
  'calendar',
  'clock',
  'file',
  'folder',
  'house',
  'settings',
  'credit-card',
  'heart',
  'star',
  'pencil',
  'trash-2',
  'copy',
  'upload',
  'eye',
  'plus',
  'check',
  'x',
  'arrow-up',
  'info',
  'triangle-alert',
]

function Icons() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Icons</CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-6 gap-2">
        {ICON_NAMES.map((name) => (
          <span
            key={name}
            title={name}
            className="flex aspect-square items-center justify-center rounded-md bg-muted"
          >
            <Icon name={name} className="size-5" />
          </span>
        ))}
      </CardContent>
    </Card>
  )
}

function Inputs() {
  const [tags, setTags] = useState(['rye', 'spelt'])
  return (
    <Card>
      <CardHeader>
        <CardTitle>Inputs</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        <InputGroup>
          <InputGroupInput placeholder="Find a recipe" aria-label="Find a recipe" />
          <InputGroupAddon>
            <Icon name="search" />
          </InputGroupAddon>
          <InputGroupAddon align="inline-end">
            <InputGroupText>12 found</InputGroupText>
          </InputGroupAddon>
        </InputGroup>
        <div className="grid gap-3">
          <Label htmlFor="uc-password">Password</Label>
          <PasswordInput>
            <PasswordInputInput id="uc-password" defaultValue="sourdough" />
            <PasswordInputToggle />
          </PasswordInput>
        </div>
        <TagsInput value={tags} onValueChange={setTags}>
          <TagsInputList aria-label="Flours">
            {tags.map((tag) => (
              <TagsInputTag key={tag} value={tag}>
                <TagsInputTagContent>
                  <TagsInputTagText />
                  <TagsInputTagRemove />
                </TagsInputTagContent>
              </TagsInputTag>
            ))}
          </TagsInputList>
          <TagsInputInput aria-label="Add a flour" placeholder="Add a flour" />
        </TagsInput>
        <Input aria-label="Email" aria-invalid defaultValue="mira@bakery" />
      </CardContent>
    </Card>
  )
}

function Checks() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Your loaf</CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-2 gap-4">
        <div className="grid content-start gap-3">
          {['Slice it', 'Wrap in paper', 'Add a card'].map((text, at) => (
            <Label key={text} className="flex items-center gap-2">
              <Checkbox defaultChecked={at < 2} />
              {text}
            </Label>
          ))}
        </div>
        <RadioGroup defaultValue="Regular" aria-label="Slices">
          {['Thin', 'Regular', 'Thick'].map((text) => (
            <Label key={text} className="flex items-center gap-2">
              <RadioGroupItem value={text} />
              {text}
            </Label>
          ))}
        </RadioGroup>
      </CardContent>
    </Card>
  )
}

function Picker() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Crust color</CardTitle>
      </CardHeader>
      <CardContent>
        <ColorPicker aria-label="Crust color" defaultValue="#a7652f">
          <ColorPickerArea>
            <ColorPickerAreaThumb />
          </ColorPickerArea>
          <ColorPickerChannelSlider channel="hue">
            <ColorPickerChannelSliderThumb />
          </ColorPickerChannelSlider>
          <div className="flex items-center gap-2">
            <ColorPickerSwatch />
            <ColorPickerInput />
          </div>
        </ColorPicker>
      </CardContent>
    </Card>
  )
}

const MARKS = Array.from({ length: 12 }, (_, at) => at * 30)

function Angle() {
  return (
    <Card>
      <CardContent className="items-center">
        <AngleSlider defaultValue={32}>
          <AngleSliderLabel>Scoring angle</AngleSliderLabel>
          <AngleSliderControl>
            <AngleSliderIndicator />
            {MARKS.map((value) => (
              <AngleSliderMarker key={value} value={value} />
            ))}
            <AngleSliderValue />
            <AngleSliderThumb />
          </AngleSliderControl>
        </AngleSlider>
      </CardContent>
    </Card>
  )
}

const FAQS: Record<string, [string, string][]> = {
  Keeping: [
    ['How long does it keep?', 'Three days in paper, cut side down.'],
    ['Can I freeze it?', 'Yes. Slice it first and toast from frozen.'],
    ['Is it vegan?', 'Every loaf except the brioche.'],
  ],
  Recipe: [
    ['Which flour?', 'Stone-ground white with 15% whole rye.'],
    ['Is there yeast?', 'No, only the starter.'],
    ['How much salt?', 'Two percent of the flour.'],
  ],
  Shop: [
    ['When do you open?', 'At seven, every day but Monday.'],
    ['Do you deliver?', 'In the harbor and the old town.'],
    ['Can I order ahead?', 'Until six the evening before.'],
  ],
}

function Questions() {
  return (
    <Card>
      <CardContent>
        <Tabs defaultValue="Keeping">
          <TabsList className="w-full">
            {Object.keys(FAQS).map((name) => (
              <TabsTrigger key={name} value={name}>
                {name}
              </TabsTrigger>
            ))}
          </TabsList>
          {Object.entries(FAQS).map(([name, faqs]) => (
            <TabsContent key={name} value={name}>
              <Accordion defaultValue={[faqs[0][0]]}>
                {faqs.map(([question, answer]) => (
                  <AccordionItem key={question} value={question}>
                    <AccordionTrigger>{question}</AccordionTrigger>
                    <AccordionContent>{answer}</AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </TabsContent>
          ))}
        </Tabs>
      </CardContent>
    </Card>
  )
}

function Alerts() {
  return (
    <Card>
      <CardContent className="grid gap-3">
        <Alert>
          <Icon name="circle-check" />
          <AlertTitle>The starter is ready</AlertTitle>
          <AlertDescription>It doubled in four hours. Use it before noon.</AlertDescription>
        </Alert>
        <Alert variant="destructive">
          <Icon name="triangle-alert" />
          <AlertTitle>Oven two is cold</AlertTitle>
          <AlertDescription>It stopped at 180 °C. Move the rye to oven one.</AlertDescription>
        </Alert>
        <Button
          variant="outline"
          onClick={() =>
            toast.add({ title: 'Batch saved', description: 'Twenty-four loaves for Saturday.' })
          }
        >
          Show a toast
        </Button>
        <Toaster />
      </CardContent>
    </Card>
  )
}

const ACTIONS: { value: string; items: [string, IconName, string?][] }[] = [
  {
    value: 'Bake',
    items: [
      ['New batch', 'plus', '⌘N'],
      ['Start a timer', 'clock'],
      ['Search recipes', 'search', '⌘F'],
    ],
  },
  {
    value: 'Shop',
    items: [
      ['Customers', 'user'],
      ['Payments', 'credit-card'],
      ['Settings', 'settings', '⌘,'],
    ],
  },
]
const actionOf = (name: string) =>
  ACTIONS.flatMap((group) => group.items).find(([n]) => n === name)!
const ACTION_GROUPS = ACTIONS.map(({ value, items }) => ({ value, items: items.map(([n]) => n) }))

function Palette() {
  return (
    <Card>
      <CardContent className="grid gap-4">
        <Command items={ACTION_GROUPS} className="rounded-lg border shadow-md">
          <CommandInput placeholder="Type a command" aria-label="Command" />
          <CommandEmpty>Nothing found.</CommandEmpty>
          <CommandList>
            {(group: (typeof ACTION_GROUPS)[number], at: number) => (
              <Fragment key={group.value}>
                {at > 0 && <CommandSeparator />}
                <CommandGroup items={group.items} heading={group.value}>
                  {group.items.map((name) => {
                    const [, icon, keys] = actionOf(name)
                    return (
                      <CommandItem key={name} value={name}>
                        <Icon name={icon} />
                        <span>{name}</span>
                        {keys && <CommandShortcut>{keys}</CommandShortcut>}
                      </CommandItem>
                    )
                  })}
                </CommandGroup>
              </Fragment>
            )}
          </CommandList>
        </Command>
        <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
          Open it with
          <KbdGroup>
            <Kbd>⌘</Kbd>
            <Kbd>K</Kbd>
          </KbdGroup>
        </p>
      </CardContent>
    </Card>
  )
}

const STOCK = ['White', 'Rye', 'Spelt']
const TODAY = '2026-12-12'
const BAKED = Object.fromEntries(
  Array.from({ length: 366 }, (_, at) => {
    const day = new Date(Date.parse(`${TODAY}T00:00:00Z`) - at * 86_400_000)
    const count = day.getUTCDay() === 1 ? 0 : (at * 37 + Math.floor(at / 7) * 11) % 15
    return [day.toISOString().slice(0, 10), count]
  }),
)

function Meters() {
  return (
    <Card>
      <CardContent className="grid gap-6">
        <MeterGroup value={[42, 24, 12]}>
          <MeterGroupLabel>Flour in store</MeterGroupLabel>
          <MeterGroupValue />
          <MeterGroupTrack>
            {STOCK.map((name, at) => (
              <MeterGroupIndicator key={name} index={at} />
            ))}
          </MeterGroupTrack>
          {STOCK.map((name, at) => (
            <MeterGroupItem key={name} index={at}>
              <MeterGroupItemLabel>{name}</MeterGroupItemLabel>
              <MeterGroupItemValue />
            </MeterGroupItem>
          ))}
        </MeterGroup>
        <CalendarHeatmap data={BAKED} today={TODAY}>
          <CalendarHeatmapViewport>
            <CalendarHeatmapGrid>
              {(layout) => (
                <>
                  <CalendarHeatmapCaption>Batches in the last year</CalendarHeatmapCaption>
                  <CalendarHeatmapGridHeader>
                    <CalendarHeatmapGridRow>
                      <CalendarHeatmapCornerCell />
                      {layout.months.map((month) => (
                        <CalendarHeatmapMonthHeader key={month.month} month={month.month} />
                      ))}
                    </CalendarHeatmapGridRow>
                  </CalendarHeatmapGridHeader>
                  <CalendarHeatmapGridBody>
                    {layout.rows.map((row) => (
                      <CalendarHeatmapGridRow key={row.key}>
                        <CalendarHeatmapWeekdayHeader weekday={row.weekday!.weekday} />
                        {row.days.map((day) => (
                          <CalendarHeatmapCell key={day.date} date={day.date} />
                        ))}
                      </CalendarHeatmapGridRow>
                    ))}
                  </CalendarHeatmapGridBody>
                </>
              )}
            </CalendarHeatmapGrid>
          </CalendarHeatmapViewport>
        </CalendarHeatmap>
      </CardContent>
    </Card>
  )
}

const FOLDERS: [string, string[]][] = [
  ['Breads', ['Country loaf', 'Seeded rye', 'Simit']],
  ['Pastry', ['Cinnamon bun', 'Croissant']],
]

function Recipes() {
  return (
    <Card>
      <CardContent className="grid gap-4">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="#">Recipes</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink href="#">Breads</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Seeded rye</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <Tree aria-label="Recipes" defaultExpanded={['Breads']} defaultValue="Seeded rye">
          {FOLDERS.map(([folder, files]) => (
            <TreeItem key={folder} value={folder}>
              <TreeItemContent>
                <TreeItemToggle keepMounted />
                <TreeItemText>{folder}</TreeItemText>
              </TreeItemContent>
              <TreeGroup>
                {files.map((name) => (
                  <TreeItem key={name} value={name}>
                    <TreeItemContent>
                      <TreeItemToggle keepMounted />
                      <TreeItemText>{name}</TreeItemText>
                    </TreeItemContent>
                  </TreeItem>
                ))}
              </TreeGroup>
            </TreeItem>
          ))}
        </Tree>
      </CardContent>
    </Card>
  )
}

function Nothing() {
  return (
    <Card>
      <CardContent className="grid gap-4">
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Icon name="folder" />
            </EmptyMedia>
            <EmptyTitle>No recipes yet</EmptyTitle>
            <EmptyDescription>Write down the first one while it is warm.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button>
              <Icon name="plus" />
              New recipe
            </Button>
          </EmptyContent>
        </Empty>
        <Pagination>
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious href="#" />
            </PaginationItem>
            {[1, 2, 3].map((page) => (
              <PaginationItem key={page}>
                <PaginationLink href="#" isActive={page === 2}>
                  {page}
                </PaginationLink>
              </PaginationItem>
            ))}
            <PaginationItem>
              <PaginationNext href="#" />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      </CardContent>
    </Card>
  )
}

export interface PreviewCard {
  /** The registry items on it. */
  names: string[]
  /** Its label, when it shows the theme and no item. */
  label?: string
  page: 'app' | 'parts'
  Card: () => ReactNode
}

const card = (page: PreviewCard['page'], names: string, Card: () => ReactNode): PreviewCard => ({
  page,
  names: names.split(' '),
  Card: memo(Card) as unknown as () => ReactNode,
})
const plain = (label: string, Card: () => ReactNode): PreviewCard => ({
  page: 'parts',
  label,
  names: [],
  Card: memo(Card) as unknown as () => ReactNode,
})

export const CARDS: PreviewCard[] = [
  card('app', 'chart segment-group', Orders),
  card('app', 'slider field button', Dough),
  card('app', 'dropdown-menu popover', Menus),
  card('app', 'calendar toggle-group', Pickup),
  card('app', 'data-table badge', Batches),
  card('app', 'prompt-input agent-avatar', Chat),
  card('app', 'input select phone-input', Address),
  card('app', 'signature-pad', Sign),
  card('app', 'stepper timer', Steps),
  card('app', 'switch item', Notify),
  card('app', 'file-upload attachment', Upload),
  card('app', 'rating textarea', Review),
  card('app', 'input-otp', Otp),
  card('app', 'avatar item badge', Team),
  plain('typography', Type),
  plain('colors', Colors),
  card('parts', 'button button-group badge', Buttons),
  plain('icons', Icons),
  card('parts', 'input-group password-input tags-input', Inputs),
  card('parts', 'checkbox radio-group', Checks),
  card('parts', 'color-picker', Picker),
  card('parts', 'angle-slider', Angle),
  card('parts', 'tabs accordion', Questions),
  card('parts', 'alert toast', Alerts),
  card('parts', 'command kbd', Palette),
  card('parts', 'meter-group calendar-heatmap', Meters),
  card('parts', 'tree breadcrumb', Recipes),
  card('parts', 'empty pagination', Nothing),
]
