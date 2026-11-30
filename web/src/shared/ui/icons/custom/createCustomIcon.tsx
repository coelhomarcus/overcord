import { useId, type ReactNode } from 'react';
import type { IconComponent } from '../createIcon';

/** One of Overcord's own icons, drawn on the same 20 px grid as the Fluent ones and taking the same props,
 * so a component uses it like any other icon. It has a single style: `weight` changes nothing.
 * `draw` gets an id unique to each drawn icon, for a mask or a clip path that cuts a shape out. */
export function createCustomIcon(name: string, draw: (id: string) => ReactNode): IconComponent {
  function Icon({ size = '1em', weight: _weight, color = 'currentColor', mirrored = false, alt, children, ...rest }: Parameters<IconComponent>[0]) {
    const id = useId();
    return (
      <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} fill={color} viewBox="0 0 20 20" transform={mirrored ? 'scale(-1, 1)' : undefined} {...rest}>
        {alt ? <title>{alt}</title> : null}
        {children}
        {draw(id)}
      </svg>
    );
  }
  Icon.displayName = name;
  return Icon;
}
