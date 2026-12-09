<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { Form } from '@hamur/ui-svelte/form'
  import { SignaturePad } from '@hamur/ui-svelte/signature-pad'
  import { Tabs } from '@hamur/ui-svelte/tabs'

  function sent(form: HTMLFormElement) {
    return [...new FormData(form)]
      .map(([key, value]) => {
        const text = String(value)
        return `${key}=${text.length > 40 ? `${text.slice(0, 40)}… (${text.length} characters)` : text}`
      })
      .join('&')
  }

  let mode = $state('draw')
  let typed = $state('')
  let drawn = $state(false)
  let submitted = $state('')
  function onFormSubmit(_values: unknown, details: { event: Event }) {
    submitted = sent(details.event.target as HTMLFormElement)
  }
</script>

<Form class="stack" {onFormSubmit}>
  <Tabs.Root class="tabs" value={mode} onValueChange={(next) => (mode = String(next))}>
    <Tabs.List class="tabs-list" aria-label="How to sign">
      <Tabs.Tab class="tab" value="draw">Draw</Tabs.Tab>
      <Tabs.Tab class="tab" value="type">Type</Tabs.Tab>
      <Tabs.Indicator class="tabs-indicator" />
    </Tabs.List>
    <Tabs.Panel class="tabs-panel" value="draw" keepMounted>
      <Field.Root name="signature" class="field">
        <Field.Label>Signature</Field.Label>
        <SignaturePad.Root
          class="signature-pad"
          required={mode === 'draw' && typed === ''}
          onValueChange={(value) => (drawn = value.length > 0)}
        >
          <SignaturePad.Control class="signature-pad-control">
            <SignaturePad.Guide class="signature-pad-guide">×</SignaturePad.Guide>
            <SignaturePad.Strokes />
          </SignaturePad.Control>
          <SignaturePad.Undo class="button signature-pad-button">Undo</SignaturePad.Undo>
          <SignaturePad.Redo class="button signature-pad-button">Redo</SignaturePad.Redo>
          <SignaturePad.Clear class="button signature-pad-button">Clear</SignaturePad.Clear>
        </SignaturePad.Root>
        <Field.Error class="error" match="valueMissing">
          Sign here, or type your name instead.
        </Field.Error>
      </Field.Root>
    </Tabs.Panel>
    <Tabs.Panel class="tabs-panel" value="type" keepMounted>
      <Field.Root name="typedName" class="field">
        <Field.Label>Full name</Field.Label>
        <Field.Control
          class="input"
          autocomplete="name"
          required={mode === 'type' && !drawn}
          value={typed}
          onValueChange={(next) => (typed = String(next))}
        />
        <Field.Description class="muted">
          Your typed name signs the form as a drawn signature would.
        </Field.Description>
        <Field.Error class="error" match="valueMissing">
          Type your name, or draw your signature instead.
        </Field.Error>
      </Field.Root>
    </Tabs.Panel>
  </Tabs.Root>
  <button class="button" type="submit">Sign</button>
  {#if submitted}
    <pre class="output">{submitted}</pre>
  {/if}
</Form>
