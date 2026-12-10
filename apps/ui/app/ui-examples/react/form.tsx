import * as React from 'react'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'

// Stands in for a server action: "admin" is taken.
async function register(username: string): Promise<Record<string, string>> {
  return username === 'admin' ? { username: 'That username is taken.' } : {}
}

export default function FormDemo() {
  const [errors, setErrors] = React.useState<Record<string, string>>({})

  return (
    <Form
      className="flex w-72 flex-col gap-4"
      errors={errors}
      onFormSubmit={async (values) => setErrors(await register(String(values.username)))}
    >
      <FormField
        name="username"
        validate={(value) => (String(value ?? '').length < 3 ? 'Use at least 3 characters.' : null)}
        render={<FormItem />}
      >
        <FormLabel>Username</FormLabel>
        <Input placeholder="admin" />
        <FormDescription>Your public display name.</FormDescription>
        <FormMessage />
      </FormField>
      <Button type="submit" className="self-start">
        Create account
      </Button>
    </Form>
  )
}
