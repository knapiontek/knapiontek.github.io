// doc/project.svg, doc/flow.svg, doc/types.svg made again from the repo: node doc/svg/make.mjs (doc/project.md: Diagrams)
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { projectSvg } from './project.mjs';
import { flowSvg } from './flow.mjs';
import { typesSvg } from './types.mjs';

const R = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
for (const [name, svg] of [['project', await projectSvg(R)], ['flow', await flowSvg()], ['types', await typesSvg(R)]]) {
  writeFileSync(join(R, 'doc', name + '.svg'), svg);
  console.log('doc/' + name + '.svg');
}
