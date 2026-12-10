import { Alert, AlertDescription, AlertTitle } from '@hamur/ui/react/alert'

export default function AlertDemo() {
  return (
    <Alert className="max-w-md">
      <AlertTitle>Update available</AlertTitle>
      <AlertDescription>Restart the app to finish installing version 2.4.</AlertDescription>
    </Alert>
  )
}
