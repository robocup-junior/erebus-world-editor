// The 2027 final rules: exclusive contact tiles, wall tokens in passages and Erebus 27 export.
import { test } from 'vitest';
import assert from 'node:assert';
import type { MapData } from '../src/lib/types';
import * as M from '../src/lib/model';
import * as R from '../src/rules/registry';

const quietly = <T>(fn: () => T): T => {
  const log = console.log;
  console.log = () => {};
  try { return fn(); } finally { console.log = log; }
};
const paint = (map: MapData, room: number, tiles: number[][], borders: Set<string>) => {
  tiles.forEach(([tx, ty]) => M.setRoom(map, 2 * tx + 1, 2 * ty + 1, room));
  return M.syncBorderWalls(map, borders);
};
// the world file's tiles with a contact tile, by kind (worldTile, halfTile)
const contactTiles = (world: string) => (world.match(/DEF \w+ (worldTile|halfTile) \{[^}]*?contact TRUE/g) || [])
  .map((t) => t.match(/(worldTile|halfTile)/)![1]);

test('the 2027 rules: final rule book, contact tiles, smiley victims and passage restrictions', () => {
  const r = R.rulesFor(2027)!;
  assert.ok(!r.draft);
  assert.strictEqual(r.book, 'https://junior.robocup.org/wp-content/uploads/2026/11/RCJRescueSimulation2027-final.pdf');
  assert.ok(!R.rulesFor(2026)!.draft);
  assert.ok(r.floors.some((k) => k.id === 'contact'));
  assert.ok(!R.rulesFor(2026)!.floors.some((k) => k.id === 'contact'));
  assert.deepStrictEqual(r.tokens.kinds.filter((k) => k.face).map((k) => [k.id, k.face]),
    [['H', 'face-frown'], ['S', 'face-meh'], ['U', 'face-smile']]);
  assert.deepStrictEqual(r.tokens.stamps.filter((s) => s.face).map((s) => s.idx).sort((a, b) => a - b), [0, 1, 2, 8, 9, 10]);
  assert.strictEqual(r.refs.passageTokens, '3.8.2, 3.8.5');
  assert.deepStrictEqual(R.upcomingYears(), []);
});

test('a contact tile can go inside the field or beside the outer wall', () => {
  const map = M.newMap(3, 3, 2027);
  assert.ok(M.setFloor(map, 3, 3, 'contact'));
  assert.strictEqual(M.floorKind(map, 3, 3), 'contact');
  assert.ok(M.setFloorKind(map, 3, 3, ''));
  assert.ok(M.setFloorKind(map, 3, 3, 'contact'));
  // a tile on the border takes it too, and loses the other floors
  M.setFloor(map, 1, 3, 'swamp');
  assert.ok(M.setFloor(map, 1, 3, 'contact'));
  assert.deepStrictEqual([M.tileOf(map, 1, 3)!.contact, M.tileOf(map, 1, 3)!.swamp], [true, false]);
  // rooms 2 and 4 too (room 4: as its creator gives the floors), and no problem for an inner one
  const big = M.newMap(4, 2, 2027);
  let borders = paint(big, 2, [[1, 0]], new Set());
  borders = paint(big, 4, [[3, 0], [3, 1]], borders);
  assert.ok(M.setFloor(big, 3, 1, 'contact'));
  assert.ok(M.setFloorKind(big, 7, 3, 'contact'));
  assert.ok(M.setFloor(map, 5, 5, 'contact'));
  assert.ok(!M.problems(map).some((p) => p.key === 'tileTwoKinds'));
});

test('a contact tile cannot also be the start, a passage or a tile with an obstacle', () => {
  const map = M.newMap(4, 2, 2027);
  paint(map, 2, [[2, 0], [3, 0], [2, 1], [3, 1]], new Set());
  assert.ok(M.setFloor(map, 3, 1, 'contact'));
  assert.strictEqual(M.setFloor(map, 3, 1, 'start'), false);
  assert.strictEqual(M.setFloor(map, 3, 1, 'obstacle'), false);
  assert.strictEqual(M.togglePassage(map, 4, 1, [3, 1]), 'taken');
  assert.ok(M.setFloor(map, 3, 1, 'clear'));
  assert.strictEqual(M.togglePassage(map, 4, 1, [3, 1]), 'open');
  assert.ok(M.setFloor(map, 1, 1, 'start'));
  assert.ok(M.setFloor(map, 1, 3, 'obstacle'));
  for (const [x, y] of [[1, 1], [3, 1], [1, 3]]) {
    assert.strictEqual(M.setFloor(map, x, y, 'contact'), false);
  }
});

test('a draft map keeps overlapping contact tiles on load and flags them until fixed', () => {
  const draft = M.newMap(4, 2, 2027);
  M.setFloor(draft, 1, 1, 'start');
  let borders = paint(draft, 2, [[2, 0], [3, 0], [2, 1], [3, 1]], new Set());
  M.togglePassage(draft, 4, 1, [3, 1]);
  borders = M.syncBorderWalls(draft, borders);
  M.setFloor(draft, 1, 3, 'obstacle');
  const conflicts = [[1, 1], [1, 3], [3, 1]];
  for (const [x, y] of conflicts) M.tileOf(draft, x, y)!.contact = true;

  const map = M.normalize(JSON.parse(JSON.stringify(M.saved(draft))));
  for (const [x, y] of conflicts) assert.ok(M.tileOf(map, x, y)!.contact);
  const problem = M.problems(map).find((p) => p.key === 'tileTwoKinds');
  assert.ok(problem?.block);
  assert.deepStrictEqual(problem.show?.tiles, [[0, 0], [0, 1], [1, 0]]);
  M.fixProblem(map, problem, borders);
  for (const [x, y] of conflicts) assert.ok(!M.tileOf(map, x, y)!.contact);
  assert.deepStrictEqual(map.startTile, { x: 1, y: 1, z: 0 });
  assert.strictEqual(M.tileOf(map, 3, 1)!.color, M.borderAt(map, 4, 1)!.pass.color);
  assert.ok(M.tileOf(map, 1, 3)!.obstacle);
  assert.ok(!M.problems(map).some((p) => p.key === 'tileTwoKinds'));
});

test('a cognitive target on a passage wall is flagged and cannot be placed again', () => {
  const map = M.newMap(4, 2, 2027);
  M.setFloor(map, 1, 1, 'start');
  let borders = paint(map, 2, [[2, 0], [3, 0], [2, 1], [3, 1]], new Set());
  const rings = { code: 'YYYYY' };
  assert.ok(M.setVictim(map, 3, 1, 'top', 'CT', false, rings));
  assert.strictEqual(M.togglePassage(map, 4, 1, [3, 1]), 'open');
  borders = M.syncBorderWalls(map, borders);
  const problem = M.problems(map).find((p) => p.key === 'victimInPassage');
  assert.ok(problem?.block);
  M.fixProblem(map, problem, borders);
  assert.ok(!M.edgeVictim(map, 3, 1));
  assert.strictEqual(M.setVictim(map, 3, 1, 'top', 'CT', false, rings), false);
});

test('Erebus 27: contact tiles in the world file (worldTile and halfTile), fakes as their smiley models', () => {
  const map = M.newMap(3, 1, 2027);
  M.setFloor(map, 1, 1, 'start');
  paint(map, 2, [[2, 0]], new Set());
  assert.ok(M.setFloor(map, 3, 1, 'contact'));
  assert.ok(M.setFloor(map, 5, 1, 'contact'));
  assert.ok(M.setVictim(map, 1, 1, 'top', 'H', true, { rot: 0 }));
  assert.ok(M.setVictim(map, 3, 1, 'top', 'S', true, { rot: 0 }));
  const world = quietly(() => M.world(map));
  assert.deepStrictEqual(contactTiles(world).sort(), ['halfTile', 'worldTile']);
  assert.strictEqual((world.match(/contact FALSE/g) || []).length, 1, 'the other tile says it is not one');
  // their bounds too, as Erebus's own worlds have them (after STARTBOUNDS, before SWAMPBOUNDS)
  const bounds = world.match(/DEF CONTACTBOUNDS Group \{[\s\S]*?\n {8}\}/)![0];
  assert.deepStrictEqual(bounds.match(/DEF contact\d+m(in|ax)/g), ['DEF contact0min', 'DEF contact0max', 'DEF contact1min', 'DEF contact1max']);
  assert.ok(world.indexOf('DEF STARTBOUNDS') < world.indexOf('DEF CONTACTBOUNDS') && world.indexOf('DEF CONTACTBOUNDS') < world.indexOf('DEF SWAMPBOUNDS'));
  const fakes = (world.match(/Fake \{[^}]*?type "(\w+)"/g) || []).map((f) => f.match(/type "(\w+)"/)![1]);
  assert.deepStrictEqual(fakes.sort(), ['phi', 'psi'], 'harmed: psi (H.stl), stable: phi (S.stl)');
  // each fake its own name (Webots warns of a name a sibling has)
  assert.deepStrictEqual((world.match(/name "Fake\d+"/g) || []).sort(), ['name "Fake0"', 'name "Fake1"']);
});

test('Erebus 26: a 2026 map is written as before - no contact field, the 2026 fakes', () => {
  const map = M.newMap(2, 1, 2026);
  M.setFloor(map, 1, 1, 'start');
  assert.ok(M.setVictim(map, 1, 1, 'top', 'H', true, { rot: 0 }));
  const world = quietly(() => M.world(map));
  assert.ok(!/\bcontact\b|CONTACTBOUNDS/.test(world));
  assert.ok(/Fake \{[^}]*?type "phi"/.test(world), 'harmed: phi');
  // a contact flag of a 2027 map switched to 2026 is not a floor there
  map.cells['3,1,0'].tile!.contact = true;
  assert.ok(!/\bcontact\b|CONTACTBOUNDS/.test(quietly(() => M.world(map))));
});
