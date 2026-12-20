// DSRT's session clips, bundled with the app and keyed by DSRT's own file name (a setting's `clip`).
// Kept out of src/lib so the Node server, which imports the catalog, never loads video files.
export const BUNDLED_VIDEOS: Record<string, number> = {
  'learn-to-surf': require('../../assets/videos/dsrt/learn-to-surf.mp4'),
  'bay-and-play': require('../../assets/videos/dsrt/bay-and-play.mp4'),
  'malibu-plus': require('../../assets/videos/dsrt/malibu-plus.mp4'),
  'malibu-turbo': require('../../assets/videos/dsrt/malibu-turbo.mp4'),
  'advanced-turns': require('../../assets/videos/dsrt/advanced-turns.mp4'),
  'expert-turns': require('../../assets/videos/dsrt/expert-turns.mp4'),
  'turns-to-barrel-tb5': require('../../assets/videos/dsrt/turns-to-barrel-tb5.mp4'),
  'pro-turns': require('../../assets/videos/dsrt/pro-turns.mp4'),
  'advanced-turn-to-barrel': require('../../assets/videos/dsrt/advanced-turn-to-barrel.mp4'),
  'chamber-barrels': require('../../assets/videos/dsrt/chamber-barrels.mp4'),
  'pro-barrels-tb7': require('../../assets/videos/dsrt/pro-barrels-tb7.mp4'),
  'pro-airs': require('../../assets/videos/dsrt/pro-airs.mp4'),
};
