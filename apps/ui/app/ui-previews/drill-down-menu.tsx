import {
  DrillDownMenu,
  DrillDownMenuViewport,
  DrillDownMenuLevel,
  DrillDownMenuBack,
  DrillDownMenuTitle,
  DrillDownMenuList,
  DrillDownMenuItem,
  DrillDownMenuLink,
  DrillDownMenuTrigger,
} from '@hamur/ui/react/drill-down-menu'

export default function DrillDownMenuDemo() {
  return (
    <DrillDownMenu className="w-xs max-w-full" aria-label="Browse">
      <DrillDownMenuViewport>
        <DrillDownMenuLevel>
          <DrillDownMenuTitle>Library</DrillDownMenuTitle>
          <DrillDownMenuList>
            <DrillDownMenuItem>
              <DrillDownMenuTrigger value="components">Components</DrillDownMenuTrigger>
            </DrillDownMenuItem>
            <DrillDownMenuItem>
              <DrillDownMenuLink href="/ui/themes">Themes</DrillDownMenuLink>
            </DrillDownMenuItem>
          </DrillDownMenuList>
        </DrillDownMenuLevel>
        <DrillDownMenuLevel value="components">
          <DrillDownMenuBack>Back</DrillDownMenuBack>
          <DrillDownMenuTitle>Components</DrillDownMenuTitle>
          <DrillDownMenuList>
            <DrillDownMenuItem>
              <DrillDownMenuLink href="/components">Headless</DrillDownMenuLink>
            </DrillDownMenuItem>
            <DrillDownMenuItem>
              <DrillDownMenuLink href="/ui/components">Styled</DrillDownMenuLink>
            </DrillDownMenuItem>
          </DrillDownMenuList>
        </DrillDownMenuLevel>
      </DrillDownMenuViewport>
    </DrillDownMenu>
  )
}
