import type { GroupName, Lab } from './types';
import { labs as content } from './content';
import { labs as controls } from './controls';
import { labs as effects } from './effects';
import { labs as surfaces } from './surfaces';

export const GROUP_ORDER: GroupName[] = [
  'Buttons',
  'Inputs',
  'Text',
  'Lists',
  'Overlays',
  'Charts',
  'Theme',
  'Effects',
  'Utilities',
];

export const LABS: Lab[] = [...controls, ...content, ...surfaces, ...effects];

export function labsByGroup(): { group: GroupName; labs: Lab[] }[] {
  return GROUP_ORDER.map((group) => ({
    group,
    labs: LABS.filter((l) => l.group === group),
  })).filter((g) => g.labs.length > 0);
}
