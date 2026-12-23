/** A small form of the styled layer's React parts, for the pages that show a theme on it. */
import { useId } from 'react'
import { Button } from '@hamur/ui/react/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@hamur/ui/react/card'
import { Input } from '@hamur/ui/react/input'
import { Label } from '@hamur/ui/react/label'
import { RadioGroup, RadioGroupItem } from '@hamur/ui/react/radio-group'

export default function InviteCard() {
  const id = useId()
  return (
    <Card>
      <CardHeader>
        <CardTitle>Invite people</CardTitle>
        <CardDescription>They join with the role you pick.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="grid gap-2">
          <Label htmlFor={`${id}-email`}>Email</Label>
          <Input id={`${id}-email`} type="email" defaultValue="grace@example.com" />
        </div>
        <RadioGroup defaultValue="editor" aria-label="Role" className="flex gap-5">
          {['Editor', 'Viewer'].map((role) => (
            <div key={role} className="flex items-center gap-2">
              <RadioGroupItem value={role.toLowerCase()} id={`${id}-${role}`} />
              <Label htmlFor={`${id}-${role}`}>{role}</Label>
            </div>
          ))}
        </RadioGroup>
      </CardContent>
      <CardFooter className="justify-end gap-2">
        <Button variant="outline">Cancel</Button>
        <Button data-ui-theme-primary="">Send invite</Button>
      </CardFooter>
    </Card>
  )
}
