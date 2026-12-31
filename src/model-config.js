// Visual settings only. These never change legal moves or server data.
// Scale is relative to the horse's hit area; width is % of the 15×15 board.
export const PIECE_LAYOUT = {
  trackWidth: 6,
  yardWidth: 8.4,
  yardFoot: .40,     // base offset from the middle of the button, in button widths
  yardYaw: -0.51,   // radians
  cameraPitch: 23,  // degrees
};

// Set the four colors (red, yellow, blue, green) independently of the board.
export const HORSE_COLORS = [
  [.91, .13, .18],
  [1, .70, .15],
  [.17, .47, .91],
  [.10, .67, .38],
];

// Single classic sculpture. The camera bias keeps the muzzle visible on vertical moves.
export const CLASSIC_STYLE={scale:.68, yardScale:.71, profileBias:.62, shadowWidth:.74};
