import { WORLD_POOLS } from '../directory';
import { globeScene, home, moveCamera, nearestPin } from '../globe';

const start = home('all');
const fingers = (gap: number) => [{ pageX: 10, pageY: 40 }, { pageX: 10 + gap, pageY: 40 }];

it('pinches in either direction, clamps zoom and ignores changes in finger count', () => {
  const zoom = (gap: number) => moveCamera(start, fingers(20), fingers(gap), 300).zoom;
  expect(zoom(60)).toBe(3);
  expect(zoom(300)).toBe(12);
  expect(zoom(10)).toBe(0.85);
  expect(moveCamera(start, fingers(20), fingers(30).slice(1), 300)).toEqual(start);
  expect(moveCamera(start, fingers(0).slice(1), fingers(100).slice(1), 300).lon).toBeLessThan(start.lon);
});

it('makes every pool selectable when its coordinates face the viewer', () => {
  for (const pool of WORLD_POOLS) {
    const { pins, height } = globeScene({ lon: pool.longitude, lat: pool.latitude, zoom: 12 }, WORLD_POOLS, 340);
    expect(pins.some(pin => pin.pools.includes(pool))).toBe(true);
    expect(nearestPin(pins, 170, height / 2)).toBeDefined();
  }
});

it('groups nearby pins and hides pools on the far side', () => {
  const [pool] = WORLD_POOLS;
  const camera = { lon: pool.longitude, lat: pool.latitude, zoom: 1 };
  const nearby = { ...pool, id: 'near', longitude: pool.longitude + 0.1 };
  const far = { ...pool, id: 'far', longitude: pool.longitude + 180, latitude: -pool.latitude };
  const { pins } = globeScene(camera, [pool, nearby, far], 340);
  expect(pins).toHaveLength(1);
  expect(pins[0].pools).toEqual([pool, nearby]);
  expect(nearestPin(pins, 0, 0)).toBeUndefined();
});
