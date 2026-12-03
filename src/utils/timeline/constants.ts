export const TRACK_HEIGHT = 460;
export const AXIS = TRACK_HEIGHT / 2;
export const TICK_Y = 11;
export const AXIS_GAP = 1;
/** Keeps level badges off the track's edges, where WebKitGTK clips the layer's last pixel row. */
export const TIER_INSET = 2;
export const CAMP_Y = 22;

export const BAND_Y = {
    kill: 50,
    fight: 50,
    boss: 74,
    fort: 110,
    keep: 110,
    objective: 164,
} as const;
