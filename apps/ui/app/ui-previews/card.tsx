import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@hamur/ui/react/card'
import { Button } from '@hamur/ui/react/button'

export default function CardDemo() {
  return (
    <Card className="w-80 max-w-full">
      <CardHeader>
        <CardTitle>Weekly report</CardTitle>
        <CardDescription>Sent every Monday at 9:00.</CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-sm">12 issues closed, 3 opened.</p>
      </CardContent>
      <CardFooter>
        <Button variant="outline" size="sm">Open report</Button>
      </CardFooter>
    </Card>
  )
}
