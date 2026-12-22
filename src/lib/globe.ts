import { geoDistance, geoGraticule, geoOrthographic, geoPath } from 'd3-geo';
import type { FeatureCollection } from 'geojson';
import land from '../data/land.json';
import type { WorldPool } from './directory';

export interface Camera { lon: number; lat: number; zoom: number }
const centers: Record<string, [number, number]> = {
  all: [-100, 20], 'North America': [-100, 28], 'South America': [-58, -15],
  Europe: [10, 48], Asia: [95, 28], Oceania: [145, -25], Africa: [22, 5],
};

export function home(region: string): Camera {
  const [lon, lat] = centers[region] ?? centers.all;
  return { lon, lat, zoom: 1 };
}

type Touch = { pageX: number; pageY: number };
const span = ([a, b]: Touch[]) => Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
export function moveCamera(start: Camera, from: Touch[], to: Touch[], diameter: number): Camera {
  if (!from.length || from.length !== to.length) return start;
  if (from.length > 1) {
    if (span(from) < 1) return start;
    return { ...start, zoom: Math.max(0.85, Math.min(12, start.zoom * span(to) / span(from))) };
  }
  const speed = 115 / (diameter * start.zoom);
  return {
    ...start,
    lon: start.lon - (to[0].pageX - from[0].pageX) * speed,
    lat: Math.max(-80, Math.min(80, start.lat + (to[0].pageY - from[0].pageY) * speed)),
  };
}

export interface Pin { x: number; y: number; pools: WorldPool[] }
const pinRadius = 30;
const grid = geoGraticule().step([30, 30])();
// Natural Earth 1:110m land, converted from the web app's land-110m.json.
export function globeScene(camera: Camera, pools: WorldPool[], width: number) {
  const height = width * 0.84;
  const radius = height * 0.46 * camera.zoom;
  const center: [number, number] = [camera.lon, camera.lat];
  const project = geoOrthographic().rotate([-camera.lon, -camera.lat])
    .translate([width / 2, height / 2]).scale(radius).clipAngle(90)
    .clipExtent([[0, 0], [width, height]]).precision(0.5);
  const pins: Pin[] = [];
  for (const pool of pools) {
    const coordinates: [number, number] = [pool.longitude, pool.latitude];
    if (geoDistance(center, coordinates) > Math.PI / 2) continue;
    const point = project(coordinates);
    if (!point) continue;
    const [x, y] = point;
    if (x < 0 || x > width || y < 0 || y > height) continue;
    const pin = pins.find(p => Math.hypot(p.x - x, p.y - y) < pinRadius);
    if (pin) pin.pools.push(pool);
    else pins.push({ x, y, pools: [pool] });
  }
  const path = geoPath(project);
  return { height, radius, pins, land: path(land as FeatureCollection), grid: path(grid) };
}

export function nearestPin(pins: Pin[], x: number, y: number) {
  let distance = pinRadius;
  let hit: Pin | undefined;
  for (const pin of pins) {
    const d = Math.hypot(pin.x - x, pin.y - y);
    if (d < distance) { hit = pin; distance = d; }
  }
  return hit;
}
