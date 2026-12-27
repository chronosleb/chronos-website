// The ten sessions' films (scripts/program/sessions.js): per session, a WebP atlas
// of 24 frames (4 columns of 800 × 560 tiles), decoded on demand and drawn
// into a 2D canvas. No WebGL.
export const FRAMES = 24;
// A decoded atlas holds about 43 MB: keep only the stage being read and the next.
const KEEP = 2;

export function atlasCache(onReady) {
  const atlases = new Map();
  return {
    // The decoded atlas, or null while it loads (or if it failed, which
    // leaves the rover poster in place).
    get(url) {
      let entry = atlases.get(url);
      if (entry) {
        atlases.delete(url);
        atlases.set(url, entry);
        return entry.ready ? entry.image : null;
      }
      entry = { image: new Image(), ready: false };
      atlases.set(url, entry);
      entry.image.src = url;
      entry.image
        .decode()
        .then(() => {
          entry.ready = true;
          if (atlases.get(url) === entry) onReady();
        })
        .catch(() => {});
      while (atlases.size > KEEP) atlases.delete(atlases.keys().next().value);
      return null;
    },
  };
}

// Each stage has four described phases of six frames.
export const phaseOf = (frame) => Math.min(3, Math.floor(frame / 6));
