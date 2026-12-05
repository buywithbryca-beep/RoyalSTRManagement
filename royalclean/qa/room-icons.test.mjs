import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as icons from '@phosphor-icons/react';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const temp = await mkdtemp(join(root, 'node_modules/.room-icons-check-'));
after(() => rm(temp, { recursive: true, force: true }));
const output = join(temp, 'room-icons.cjs');
await build({ entryPoints: [join(root, 'src/components/RoomIcon.tsx')], outfile: output, bundle: true, platform: 'node', format: 'cjs', jsx: 'automatic', external: ['react', 'react/jsx-runtime'], mainFields: ['module', 'main'] });
const { RoomIcon, getRoomIcon } = createRequire(import.meta.url)(output);
const expected = {
  Entry: 'DoorOpenIcon', Kitchen: 'CookingPotIcon', 'Living Room': 'CouchIcon',
  'Primary Bedroom': 'BedIcon', 'Bedroom 2': 'BedIcon', Bathroom: 'BathtubIcon',
  Laundry: 'WashingMachineIcon', Balcony: 'SunHorizonIcon',
};
for (const [roomName, icon] of Object.entries(expected)) {
  test(roomName + ' renders its matching duotone icon, not a house', () => {
    const actual = renderToStaticMarkup(createElement(RoomIcon, { roomName, size: 27 }));
    const correct = renderToStaticMarkup(createElement(icons[icon], { size: 27, weight: 'duotone', 'aria-hidden': 'true' }));
    const house = renderToStaticMarkup(createElement(icons.HouseIcon, { size: 27, weight: 'duotone', 'aria-hidden': 'true' }));
    assert.equal(actual, correct);
    assert.notEqual(actual, house);
    assert.match(actual, /aria-hidden="true"/);
    assert.match(actual, /width="27"/);
  });
}
test('Matching tolerates case/whitespace and unknown rooms use a neutral tile icon', () => {
  assert.equal(getRoomIcon('  KITCHEN  '), getRoomIcon('Kitchen'));
  assert.equal(renderToStaticMarkup(createElement(RoomIcon, { roomName: 'Unconfigured room', size: 25 })), renderToStaticMarkup(createElement(icons.SquaresFourIcon, { size: 25, weight: 'duotone', 'aria-hidden': 'true' })));
});
test('Both room grids use shared icons without changing navigation or completion labels', async () => {
  const actual = await readFile(join(root, 'src/components/PracticeRooms.tsx'), 'utf8');
  const preview = await readFile(join(root, 'src/App.tsx'), 'utf8');
  assert.match(actual, /<RoomIcon roomName=\{room.name\} size=\{27\} \/>/);
  assert.match(preview, /<RoomIcon roomName=\{room\} size=\{25\} \/>/);
  assert.doesNotMatch(actual, /HouseIcon/);
  assert.match(actual, /props.navigate\(`\/clean\/job\/rooms\/\$\{room.id\}`\)/);
  assert.match(actual, /statusLabels\[state.status\]/);
  assert.match(actual, /CheckCircleIcon size=\{19\} weight="fill"/);
});
