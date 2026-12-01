// Saltwake — every tuning number in one place.
// The world is a chart 3200 x 2200 units; the canvas shows a 1016 x 800
// window of it beside the 264 px crew & cargo panel.

var SW_CONFIG = {
  viewW: 1016,
  viewH: 800,
  worldW: 3200,
  worldH: 2200,

  goalGold: 1000,

  player: {
    hullMax: 60,
    crewStart: 8,
    crewMax: 16,
    gunsStart: 4,
    gunsMax: 10,
    holdStart: 12,
    holdMax: 30,
    turnRate: 1.55,        // rad/s at full helm
    accel: 40,             // units/s^2 at full sail on a run
    drag: 0.55,            // water drag coefficient
    sailSteps: ['Bare poles', 'Half sail', 'Full sail'],
  },

  // Speed factor by point of sail: angle between heading and the wind's
  // source direction. In irons (sailing straight at the wind) you crawl.
  pointsOfSail: [
    { maxAngle: 0.55, factor: 0.22, name: 'In irons — she will not answer' },
    { maxAngle: 1.05, factor: 0.55, name: 'Close hauled, pinching' },
    { maxAngle: 1.85, factor: 0.9, name: 'On the beam, lively' },
    { maxAngle: 2.6, factor: 1.0, name: 'Broad reach — flying' },
    { maxAngle: 3.15, factor: 0.85, name: 'Running before it' },
  ],

  wind: {
    shiftEvery: [14, 26],  // seconds between wind shifts
    shiftAmount: 0.45,     // radians, either way
    baseSpeed: 1.0,
  },

  combat: {
    range: 330,            // cannon range in world units
    reloadBase: 4.2,       // seconds, scaled by crew on the guns
    ballSpeed: 460,
    ballDamage: [5, 9],    // per ball that strikes
    enemyReload: 5.5,
    enemyRange: 300,
  },

  cargoKinds: [
    { id: 'rum', name: 'Barrels of rum', size: 2, buy: 14, sell: 30 },
    { id: 'silk', name: 'Bolts of silk', size: 2, buy: 26, sell: 55 },
    { id: 'spice', name: 'Sacks of spice', size: 1, buy: 18, sell: 38 },
    { id: 'sugar', name: 'Crates of sugar', size: 3, buy: 16, sell: 34 },
    { id: 'treasure', name: 'Dug-up treasure', size: 2, buy: 0, sell: 85 },
  ],

  prices: {
    repairPerPoint: 1,
    crewHire: 12,
    cannon: 90,
    holdUpgrade: 70,       // +4 hold space
    sailUpgrade: 80,       // +8% speed, stacks to 3
  },

  enemy: {
    count: 4,
    hull: 42,
    speed: 46,
    aggroRange: 560,
    fleeAtHull: 12,
  },

  storm: {
    count: 2,
    radius: 210,
    damagePerSecond: 1.6,
    windBoost: 1.7,
    drift: 14,
  },
};
