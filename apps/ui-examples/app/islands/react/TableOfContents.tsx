import { Sticky } from '@hamur/ui-react/sticky'
import { TableOfContents } from '@hamur/ui-react/table-of-contents'
import { play } from './_play'

const SECTIONS = [
  {
    id: 'toc-flour',
    title: 'Flour',
    text: [
      'Flour sets how much water the dough can hold and how open the crumb gets.',
      'Start with a strong white flour and add whole grain a little at a time.',
      'Weigh it: a cup of flour changes with the way it was filled.',
    ],
    children: [
      {
        id: 'toc-protein',
        title: 'Protein',
        text: [
          'Flour with more protein builds a tighter net of gluten and takes more water.',
          'Soft wheat makes a tender loaf that spreads in the oven.',
          'Rye has little of it, so a rye dough stays sticky by nature.',
        ],
      },
      {
        id: 'toc-storing',
        title: 'Storing flour',
        text: [
          'Keep flour dry, closed and out of the sun.',
          'Whole grain flour turns sooner, because the germ holds oil.',
          'A cold cupboard is enough for a month of baking.',
        ],
      },
    ],
  },
  {
    id: 'toc-water',
    title: 'Water',
    text: [
      'Water wakes the starter and lets the gluten form.',
      'A wetter dough gives a lighter crumb and is harder to shape.',
      'In a warm kitchen use it cooler, so the rise does not run ahead.',
    ],
    children: [],
  },
  {
    id: 'toc-shaping',
    title: 'Shaping',
    text: [
      'Turn the dough out on a lightly floured table and be gentle with the gas.',
      'Fold the far side to the middle, then roll it toward you.',
      'Tension on the skin keeps the loaf tall.',
    ],
    children: [],
  },
  {
    id: 'toc-baking',
    title: 'Baking',
    text: [
      'Bake in a hot, closed pot, then lift the lid to brown the crust.',
    ],
    children: [],
  },
]

export default function TableOfContentsExample() {
  return (
    <div className="toc-frame" role="region" aria-label="Sourdough handbook" tabIndex={0}>
      <Sticky className="toc-bar" render={<header />} {...play('Sticky')}>
        <strong>Sourdough handbook</strong>
      </Sticky>
      <div className="toc-columns">
        <Sticky className="toc-side" stack={false} {...play('Sticky')}>
          <TableOfContents.Root className="toc" defaultValue="toc-flour" {...play('Root')}>
            <TableOfContents.List className="toc-list" {...play('List')}>
              {SECTIONS.map((section) => (
                <TableOfContents.Item key={section.id} className="toc-item" {...play('Item')}>
                  <TableOfContents.Link className="toc-link" href={`#${section.id}`} {...play('Link')}>
                    {section.title}
                  </TableOfContents.Link>
                  {section.children.length > 0 && (
                    <TableOfContents.List className="toc-list" {...play('List')}>
                      {section.children.map((child) => (
                        <TableOfContents.Item key={child.id} className="toc-item" {...play('Item')}>
                          <TableOfContents.Link className="toc-link" href={`#${child.id}`} {...play('Link')}>
                            {child.title}
                          </TableOfContents.Link>
                        </TableOfContents.Item>
                      ))}
                    </TableOfContents.List>
                  )}
                </TableOfContents.Item>
              ))}
            </TableOfContents.List>
          </TableOfContents.Root>
        </Sticky>
        <div className="toc-content">
          {SECTIONS.map((section) => (
            <section key={section.id} className="toc-section">
              <h3 id={section.id}>{section.title}</h3>
              {section.text.map((text) => (
                <p key={text} className="toc-text">
                  {text}
                </p>
              ))}
              {section.children.map((child) => (
                <div key={child.id}>
                  <h4 id={child.id}>{child.title}</h4>
                  {child.text.map((text) => (
                    <p key={text} className="toc-text">
                      {text}
                    </p>
                  ))}
                </div>
              ))}
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}
