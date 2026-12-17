import fs from 'node:fs';
import path from 'node:path';

export type LatLng = [number, number];

const TRACKS_DIR = path.resolve(process.cwd(), 'src/content/flights/tracks');
const MAX_POINTS = 600;

function downsample(points: LatLng[], maxPoints = MAX_POINTS): LatLng[] {
  if (points.length <= maxPoints) return points;
  const result: LatLng[] = [points[0]];
  const step = (points.length - 1) / (maxPoints - 1);
  for (let i = 1; i < maxPoints - 1; i++) {
    result.push(points[Math.round(i * step)]);
  }
  result.push(points[points.length - 1]);
  return result;
}

function parseKmlCoordinates(kml: string): LatLng[] {
  // Prefer <gx:coord>lng lat [alt]</gx:coord> when present (FlightAware / Google Earth tracks)
  const gxPoints: LatLng[] = [];
  const gxRegex = /<gx:coord>\s*([^\s<]+)\s+([^\s<]+)(?:\s+[^\s<]+)?\s*<\/gx:coord>/g;
  let match: RegExpExecArray | null;
  while ((match = gxRegex.exec(kml)) !== null) {
    const lng = Number(match[1]);
    const lat = Number(match[2]);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      gxPoints.push([lat, lng]);
    }
  }
  if (gxPoints.length > 1) {
    return gxPoints;
  }

  // Fallback to <coordinates>lng,lat[,alt] ...</coordinates>
  const coordBlocks: LatLng[][] = [];
  const coordRegex = /<coordinates>([\s\S]*?)<\/coordinates>/g;
  while ((match = coordRegex.exec(kml)) !== null) {
    const blockPoints: LatLng[] = [];
    const tokens = match[1].trim().split(/\s+/);
    for (const token of tokens) {
      if (!token) continue;
      const [lngStr, latStr] = token.split(',');
      const lng = Number(lngStr);
      const lat = Number(latStr);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        blockPoints.push([lat, lng]);
      }
    }
    if (blockPoints.length > 0) {
      coordBlocks.push(blockPoints);
    }
  }

  if (coordBlocks.length === 0) return [];

  // If there is a single multi-point LineString block, use the longest one
  const longestBlock = coordBlocks.reduce((a, b) => (b.length > a.length ? b : a), []);
  if (longestBlock.length > 1 && longestBlock.length >= coordBlocks.length) {
    return longestBlock;
  }

  // Otherwise, some KMLs (e.g. Flightradar24 exports) emit one <coordinates> per segment/point
  // and may repeat the track in a second folder, creating a jump from destination back to origin.
  const flat = coordBlocks.flat();
  for (let i = 1; i < flat.length; i++) {
    const dLat = flat[i][0] - flat[i - 1][0];
    const dLng = flat[i][1] - flat[i - 1][1];
    if (Math.hypot(dLat, dLng) > 2) {
      return flat.slice(0, i);
    }
  }
  return flat;
}

/**
 * Loads and parses a KML track for the given flight slug, returning
 * `[lat, lng]` pairs or `null` if no track file exists.
 */
export function getFlightTrack(slug: string): LatLng[] | null {
  const filePath = path.join(TRACKS_DIR, `${slug}.kml`);
  if (!fs.existsSync(filePath)) {
    return null;
  }

  const kml = fs.readFileSync(filePath, 'utf-8');
  const points = parseKmlCoordinates(kml);
  if (points.length < 2) {
    return null;
  }

  return downsample(points);
}
