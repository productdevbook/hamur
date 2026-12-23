/**
 * `/ui/themes`'s previews: the styled layer's React parts on cards, read through the live tokens.
 * `ThemeCards` stands on the wall, `MoreParts` in the page.
 */
import { VisAxis, VisGroupedBar } from '@unovis/react'
import { Badge } from '@hamur/ui/react/badge'
import { Button } from '@hamur/ui/react/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@hamur/ui/react/card'
import { ChartContainer, type ChartConfig } from '@hamur/ui/react/chart'
import { Checkbox } from '@hamur/ui/react/checkbox'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@hamur/ui/react/dialog'
import { Label } from '@hamur/ui/react/label'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@hamur/ui/react/select'
import { Switch } from '@hamur/ui/react/switch'
import InviteCard from './InviteCard'

const frameworks = [
  { label: 'React', value: 'react' },
  { label: 'Vue', value: 'vue' },
  { label: 'Svelte', value: 'svelte' },
  { label: 'Angular', value: 'angular' },
  { label: 'Solid', value: 'solid' },
]

type Datum = { month: string; desktop: number; mobile: number; tablet: number }
const data: Datum[] = [
  { month: 'January', desktop: 186, mobile: 80, tablet: 42 },
  { month: 'February', desktop: 305, mobile: 200, tablet: 96 },
  { month: 'March', desktop: 237, mobile: 120, tablet: 64 },
  { month: 'April', desktop: 73, mobile: 190, tablet: 88 },
  { month: 'May', desktop: 209, mobile: 130, tablet: 70 },
  { month: 'June', desktop: 214, mobile: 140, tablet: 102 },
]
const config = {
  desktop: { label: 'Desktop', color: 'var(--chart-1)' },
  mobile: { label: 'Mobile', color: 'var(--chart-2)' },
  tablet: { label: 'Tablet', color: 'var(--chart-3)' },
} satisfies ChartConfig

const MEMBERS = [
  ['Grace Hopper', 'Editor'],
  ['Ada Lovelace', 'Admin'],
  ['Alan Turing', 'Viewer'],
]

export function ThemeCards() {
  return (
    <div className="ui-surface ui-theme-cards" data-ui-theme-preview="">
      <InviteCard />
      <Card>
        <CardHeader>
          <CardTitle>Members</CardTitle>
          <CardDescription>Everyone with access to the project.</CardDescription>
        </CardHeader>
        <CardContent className="grid flex-1 content-start">
          {MEMBERS.map(([name, role]) => (
            <div
              key={name}
              className="flex items-center justify-between border-b border-border py-2.5 text-sm"
            >
              {name}
              <Badge variant={role === 'Admin' ? 'default' : 'secondary'}>{role}</Badge>
            </div>
          ))}
        </CardContent>
        <CardFooter className="justify-end gap-2">
          <Button variant="secondary">Export</Button>
          <Dialog>
            <DialogTrigger render={<Button variant="destructive" />} data-ui-theme-dialog="">
              Remove
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Remove Alan Turing?</DialogTitle>
                <DialogDescription>They lose access to the project at once.</DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
                <DialogClose render={<Button />}>Remove</DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </CardFooter>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Visitors</CardTitle>
          <CardDescription>--chart-1 to --chart-3, January to June.</CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer config={config} data={data} index="month" className="min-h-40 w-full">
            <VisGroupedBar
              x={(_: Datum, i: number) => i}
              y={[(d: Datum) => d.desktop, (d: Datum) => d.mobile, (d: Datum) => d.tablet]}
              color={['var(--color-desktop)', 'var(--color-mobile)', 'var(--color-tablet)']}
            />
            <VisAxis
              type="x"
              tickValues={data.map((_, i) => i)}
              tickFormat={(i: number | Date) => data[Number(i)].month.slice(0, 3)}
            />
            <VisAxis type="y" />
          </ChartContainer>
        </CardContent>
      </Card>
    </div>
  )
}

export function MoreParts() {
  return (
    <div className="ui-surface ui-theme-more" data-ui-theme-preview="">
      <Card>
        <CardHeader>
          <CardTitle>Buttons and badges</CardTitle>
          <CardDescription>Every variant reads the theme.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="flex flex-wrap gap-2">
            <Button>Default</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="destructive">Destructive</Button>
            <Button variant="link">Link</Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge>Badge</Badge>
            <Badge variant="secondary">Secondary</Badge>
            <Badge variant="outline">Outline</Badge>
            <Badge variant="destructive">Destructive</Badge>
          </div>
          <Label className="flex items-center gap-2">
            <Checkbox defaultChecked />
            Accept the terms
          </Label>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Deploy</CardTitle>
          <CardDescription>A field and a switch.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="grid gap-2">
            <Label id="ui-themes-fw-label">Framework</Label>
            <Select items={frameworks} defaultValue="react">
              <SelectTrigger
                className="w-full"
                aria-labelledby="ui-themes-fw-label"
                data-ui-theme-select=""
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {frameworks.map((fw) => (
                    <SelectItem key={fw.value} value={fw.value}>
                      {fw.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
          <Label className="flex items-center gap-2">
            <Switch defaultChecked />
            Deploy on push
          </Label>
        </CardContent>
      </Card>
    </div>
  )
}
