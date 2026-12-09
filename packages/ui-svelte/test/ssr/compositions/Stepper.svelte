<script lang="ts">
  import { Stepper } from '../../../src/stepper'
</script>

<Stepper.Root defaultValue="shipping">
  <Stepper.List aria-label="Checkout">
    <Stepper.Item value="address">
      <Stepper.Trigger>
        <Stepper.Indicator />
        <Stepper.Title>Address</Stepper.Title>
        <Stepper.Description>Where to send it</Stepper.Description>
      </Stepper.Trigger>
      <Stepper.Separator />
      <Stepper.Panel value="address">Address details</Stepper.Panel>
    </Stepper.Item>
    <Stepper.Item value="shipping" optional>
      <Stepper.Trigger>
        <Stepper.Indicator />
        <Stepper.Title>Shipping</Stepper.Title>
      </Stepper.Trigger>
      <Stepper.Panel value="shipping">Shipping details</Stepper.Panel>
    </Stepper.Item>
  </Stepper.List>
  <Stepper.Previous>Back</Stepper.Previous>
  <Stepper.Next>Continue</Stepper.Next>
  <Stepper.Value />
</Stepper.Root>
<Stepper.Root pattern="tabs" defaultValue="b">
  <Stepper.List aria-label="Setup">
    <Stepper.Item value="a">
      <Stepper.Trigger><Stepper.Title>A</Stepper.Title></Stepper.Trigger>
    </Stepper.Item>
    <Stepper.Item value="b">
      <Stepper.Trigger><Stepper.Title>B</Stepper.Title></Stepper.Trigger>
    </Stepper.Item>
  </Stepper.List>
  <Stepper.Panel value="a">Panel A</Stepper.Panel>
  <Stepper.Panel value="b">Panel B</Stepper.Panel>
</Stepper.Root>
<p>after</p>
