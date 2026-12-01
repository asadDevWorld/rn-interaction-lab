import type { ComponentType } from 'react';

export type GroupName =
  | 'Buttons'
  | 'Inputs'
  | 'Text'
  | 'Lists'
  | 'Overlays'
  | 'Charts'
  | 'Theme'
  | 'Effects'
  | 'Utilities';

/** One interaction in the lab. `Component` fills the area under the lab header (dark background, no safe-area top). */
export interface Lab {
  id: string;
  title: string;
  /** One line shown in the list and under the title: what to try. */
  blurb: string;
  group: GroupName;
  Component: ComponentType;
}
