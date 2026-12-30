// Visual settings only. These never change legal moves or server data.
// Scale is relative to the horse's hit area; width is % of the 15×15 board.
export const PIECE_LAYOUT = {
  trackWidth: 6,
  yardWidth: 8.4,
  trackArtWidth: 128,
  trackArtHeight: 143,
  yardArtWidth: 130,
  yardArtHeight: 148,
  yardYaw: -0.62,   // radians
  cameraPitch: 27,  // degrees
};

// Set the four colors (red, yellow, blue, green) independently of the board.
export const HORSE_COLORS = [
  [.86, .095, .16],
  [.98, .66, .12],
  [.16, .42, .86],
  [.09, .61, .33],
];

// Visual calibration of each actual 3D mesh. The footprint and hops use the
// same layout above. profileBias makes the source silhouette easier to read.
export const MODEL_STYLES = {
  source:  {scale: .60, yardScale: .70, profileBias: .55, shadowWidth: .80},
  classic: {scale: .61, yardScale: .72, profileBias: .57, shadowWidth: .73},
  full:    {scale: .55, yardScale: .64, profileBias: .50, shadowWidth: 1.02},
};
