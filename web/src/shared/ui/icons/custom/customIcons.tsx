import { createCustomIcon } from './createCustomIcon';

// Icons Overcord draws itself, where neither Fluent nor a brand logo has the shape we want.
// web/scripts/buildIcons.ts leaves every icon exported here out of the generated Fluent module.

/** A full disc with the question mark cut out of it: the top bar's way into Support. */
export const HelpIcon = createCustomIcon('HelpIcon', (id) => (
  <>
    <mask id={id}>
      <rect width="20" height="20" fill="#fff" />
      <path d="M7.7 7.9a2.35 2.35 0 1 1 3.3 2.15c-.65.3-1 .75-1 1.45v.35" fill="none" stroke="#000" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="10" cy="14.55" r="1.2" fill="#000" />
    </mask>
    <circle cx="10" cy="10" r="8.5" mask={`url(#${id})`} />
  </>
));

/** A paintbrush on the diagonal, handle up and right, its head curving to a point at the bottom left. */
export const BrushIcon = createCustomIcon('BrushIcon', () => (
  <>
    <path d="M15.47 2.27L11.27 6.47L13.53 8.73L17.73 4.53A1.6 1.6 0 0 0 15.47 2.27Z" />
    <path d="M10.63 7.11L12.89 9.37C13.9 11.2 13.4 13.6 11.7 15.2C9.6 17.2 6 18.1 2 18C3.5 16.8 4 15.3 4.3 13.6C4.7 11 6.5 8.2 10.63 7.11Z" />
  </>
));
