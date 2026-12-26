// Where a photo was taken, from the GPS position its camera saved.

// exif: the buffer sharp's metadata() returns. Gives { lat, lon } or null.
export function readPosition(exif) {
  try {
    const b = exif.subarray(exif.toString('latin1', 0, 4) === 'Exif' ? 6 : 0);
    const le = b.toString('latin1', 0, 2) === 'II';
    const u16 = (o) => (le ? b.readUInt16LE(o) : b.readUInt16BE(o));
    const u32 = (o) => (le ? b.readUInt32LE(o) : b.readUInt32BE(o));
    const table = (o) => new Map(Array.from({ length: u16(o) }, (_, i) => [u16(o + 2 + i * 12), o + 10 + i * 12]));
    const gps = table(u32(table(u32(4)).get(0x8825)));
    const angle = (refTag, tag, negative) => {
      const at = u32(gps.get(tag));                       // degrees, minutes, seconds as fractions
      const value = [0, 8, 16].reduce((sum, d, i) => sum + u32(at + d) / u32(at + d + 4) / 60 ** i, 0);
      const ref = gps.get(refTag);
      return b.toString('latin1', ref, ref + 1) === negative ? -value : value;
    };
    const lat = angle(1, 2, 'S'), lon = angle(3, 4, 'W');
    return Number.isFinite(lat) && Number.isFinite(lon) && (lat || lon) ? { lat, lon } : null;
  } catch {
    return null;                                          // no GPS, or metadata we can't read
  }
}

export function findNeighborhood(position, areas) {
  if (!position) return null;
  const { lat, lon } = position;
  const inside = ({ rings }) => {
    let odd = false;
    for (const ring of rings) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i], [xj, yj] = ring[j];
        if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) odd = !odd;
      }
    }
    return odd;
  };
  return areas.find(inside)?.name ?? null;
}
