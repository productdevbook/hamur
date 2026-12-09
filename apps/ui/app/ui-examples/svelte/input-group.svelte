<script lang="ts">
  import {
    InputGroup,
    InputGroupAddon,
    InputGroupButton,
    InputGroupInput,
    InputGroupText,
    InputGroupTextarea,
  } from '#lib/components/ui/input-group/index.js'
  import { Separator } from '#lib/components/ui/separator/index.js'
</script>

<div class="grid w-sm max-w-full gap-6">
  <InputGroup>
    <InputGroupInput placeholder="Search..." aria-label="Search" />
    <InputGroupAddon>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <circle cx="11" cy="11" r="8" />
        <path d="m21 21-4.3-4.3" />
      </svg>
    </InputGroupAddon>
    <InputGroupAddon align="inline-end">12 results</InputGroupAddon>
  </InputGroup>
  <InputGroup>
    <InputGroupInput placeholder="example.com" class="pl-1!" aria-label="Website" />
    <InputGroupAddon>
      <InputGroupText>https://</InputGroupText>
    </InputGroupAddon>
    <InputGroupAddon align="inline-end">
      <InputGroupButton class="rounded-full" size="icon-xs" aria-label="Info">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="10" />
          <path d="M12 16v-4" />
          <path d="M12 8h.01" />
        </svg>
      </InputGroupButton>
    </InputGroupAddon>
  </InputGroup>
  <InputGroup>
    <InputGroupTextarea placeholder="Ask, Search or Chat..." aria-label="Message" />
    <InputGroupAddon align="block-end">
      <InputGroupButton variant="outline" class="rounded-full" size="icon-xs" aria-label="Add">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M5 12h14" />
          <path d="M12 5v14" />
        </svg>
      </InputGroupButton>
      <InputGroupText class="ml-auto">52% used</InputGroupText>
      <Separator orientation="vertical" class="h-4!" />
      <InputGroupButton variant="default" class="rounded-full" size="icon-xs" aria-label="Send">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="m5 12 7-7 7 7" />
          <path d="M12 19V5" />
        </svg>
      </InputGroupButton>
    </InputGroupAddon>
  </InputGroup>
  <InputGroup>
    <InputGroupInput placeholder="@shadcn" aria-label="Username" />
    <InputGroupAddon align="inline-end">
      <div
        class="flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
          class="size-3"
        >
          <path d="M20 6 9 17l-5-5" />
        </svg>
      </div>
    </InputGroupAddon>
  </InputGroup>
</div>
