<template>
  <main class="page">
    <h1>hamur ui on Nuxt</h1>
    <p class="muted">
      Every component of <code>@hamur/ui-vue</code> is auto-imported; only the ones this page uses
      are in its bundle.
    </p>

    <FieldRoot name="email" class="field">
      <FieldLabel>Email</FieldLabel>
      <FieldControl class="input" type="email" required placeholder="name@example.com" />
      <FieldDescription class="muted">We never share your address.</FieldDescription>
    </FieldRoot>

    <label class="row">
      <SwitchRoot class="switch" :default-checked="true">
        <SwitchThumb class="thumb" />
      </SwitchRoot>
      Airplane mode
    </label>

    <div class="row">
      <TooltipProvider>
        <TooltipRoot>
          <TooltipTrigger class="button" aria-label="Bold">B</TooltipTrigger>
          <TooltipPortal>
            <TooltipPositioner :side-offset="8">
              <TooltipPopup class="popup">Bold</TooltipPopup>
            </TooltipPositioner>
          </TooltipPortal>
        </TooltipRoot>
      </TooltipProvider>

      <DialogRoot>
        <DialogTrigger class="button">Open dialog</DialogTrigger>
        <DialogPortal>
          <DialogBackdrop class="backdrop" />
          <DialogPopup class="dialog popup">
            <DialogTitle>Discard draft?</DialogTitle>
            <DialogDescription class="muted">
              Your changes will be lost. This cannot be undone.
            </DialogDescription>
            <div class="row">
              <DialogClose class="button">Keep editing</DialogClose>
              <DialogClose class="button">Discard</DialogClose>
            </div>
          </DialogPopup>
        </DialogPortal>
      </DialogRoot>
    </div>
  </main>
</template>
