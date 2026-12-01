import type { PresetId } from '../../types/studio';
import { generateExplosionFormation } from './explosion';
import { generateFireworksFormation } from './fireworks';
import { generateGalaxyFormation } from './galaxy';
import { generateHeartFormation } from './heart';
import { generateSphereFormation } from './sphere';
import { generateSpiralFormation } from './spiral';
import { generateTextFormation } from './text';
import type { FormationBuffers } from './types';
import { generateWavesFormation } from './waves';

export { FORMATION_MODE_INDEX, particleHash } from './types';
export type { FormationBuffers } from './types';

export function populateFormationBuffers(
  presetId: PresetId,
  count: number,
  out: FormationBuffers,
): void {
  switch (presetId) {
    case 'galaxy':
      generateGalaxyFormation(count, out);
      break;
    case 'sphere':
      generateSphereFormation(count, out);
      break;
    case 'heart':
      generateHeartFormation(count, out);
      break;
    case 'explosion':
      generateExplosionFormation(count, out);
      break;
    case 'spiral':
      generateSpiralFormation(count, out);
      break;
    case 'waves':
      generateWavesFormation(count, out);
      break;
    case 'fireworks':
      generateFireworksFormation(count, out);
      break;
    case 'text-formation':
      generateTextFormation(count, out);
      break;
  }
}
