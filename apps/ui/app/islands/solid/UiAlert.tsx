import { Alert, AlertDescription, AlertTitle } from '@hamur/ui/solid/alert'

export default function AlertDemo() {
  return (
    <Alert class="max-w-md">
      <AlertTitle>Update available</AlertTitle>
      <AlertDescription>Restart the app to finish installing version 2.4.</AlertDescription>
    </Alert>
  )
}
