import { LinkCard, LinkCardLink } from '@hamur/ui/react/link-card'

export default function LinkCardDemo() {
  return (
    <LinkCard className="max-w-sm">
      <LinkCardLink href="/ui/components">Styled components</LinkCardLink>
      <p>Browse the collection and copy the parts you need into your project.</p>
      <a
        className="mt-1 inline-flex min-h-8 w-fit items-center rounded-md bg-muted px-3 font-medium hover:underline focus-visible:ring-2 focus-visible:ring-foreground"
        href="/ui/themes"
      >
        View themes
      </a>
    </LinkCard>
  )
}
