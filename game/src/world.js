// Saltwake — the chart itself: islands with ports and buried gold,
// drifting storm cells, and the waters between. Built from a seed, so
// the chart is the same every run.

var SW_world = (function () {
  // Island shapes are circles with a ring of radius bumps, drawn as
  // jagged coastlines. Ports sit on two of the islands; the rest hide
  // treasure under a painted X.
  function makeIsland(rng, x, y, r, name, kind) {
    var bumps = [];
    var n = 14;
    for (var i = 0; i < n; i++) bumps.push(rng.range(0.82, 1.12));
    return {
      x: x, y: y, r: r, bumps: bumps, name: name, kind: kind,
      palms: makePalms(rng, x, y, r),
    };
  }

  function makePalms(rng, x, y, r) {
    var palms = [];
    var count = Math.floor(r / 26);
    for (var i = 0; i < count; i++) {
      var a = rng.range(0, Math.PI * 2);
      var d = rng.range(0.15, 0.62) * r;
      palms.push({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, lean: rng.range(-0.4, 0.4) });
    }
    return palms;
  }

  function build(seed) {
    var rng = makeRandom(seed);
    var islands = [];

    // The two ports: Tortuga in the south-west, Port Royal north-east,
    // so a trading run crosses the whole chart.
    var tortuga = makeIsland(rng, 430, 1790, 150, 'Tortuga', 'port');
    var portRoyal = makeIsland(rng, 2790, 430, 165, 'Port Royal', 'port');
    islands.push(tortuga, portRoyal);

    var wildSpots = [
      { x: 1050, y: 620, r: 120, name: 'Isla de la Serpiente' },
      { x: 1620, y: 1080, r: 140, name: 'Cayo Hueso' },
      { x: 2260, y: 760, r: 105, name: 'Isla Muerta' },
      { x: 880, y: 1420, r: 95, name: 'Cayo Verde' },
      { x: 2050, y: 1560, r: 125, name: 'Isla del Viento' },
      { x: 1450, y: 330, r: 85, name: 'The Widow\'s Tooth' },
      { x: 2680, y: 1180, r: 90, name: 'Cayo Blanco' },
    ];
    wildSpots.forEach(function (spot) {
      islands.push(makeIsland(rng, spot.x, spot.y, spot.r, spot.name, 'wild'));
    });

    // Buried treasure: one X on each wild island, two on the big ones.
    var treasures = [];
    islands.forEach(function (island) {
      if (island.kind !== 'wild') return;
      var count = island.r > 130 ? 2 : 1;
      for (var i = 0; i < count; i++) {
        var a = rng.range(0, Math.PI * 2);
        var d = rng.range(0.3, 0.55) * island.r;
        treasures.push({
          x: island.x + Math.cos(a) * d,
          y: island.y + Math.sin(a) * d,
          island: island,
          dug: false,
          respawnAt: 0,
        });
      }
    });

    var storms = [];
    for (var s = 0; s < SW_CONFIG.storm.count; s++) {
      storms.push({
        x: rng.range(700, 2600),
        y: rng.range(500, 1800),
        r: SW_CONFIG.storm.radius,
        vx: rng.range(-1, 1) * SW_CONFIG.storm.drift,
        vy: rng.range(-1, 1) * SW_CONFIG.storm.drift,
        phase: rng.range(0, Math.PI * 2),
      });
    }

    return {
      islands: islands,
      ports: [
        { island: tortuga, name: 'Tortuga', flavour: 'A free port: no questions, high prices, rum that strips paint.', sellBonus: 1.15 },
        { island: portRoyal, name: 'Port Royal', flavour: 'The king\'s harbour. They buy silk dear and watch your flag twice.', sellBonus: 1.0 },
      ],
      treasures: treasures,
      storms: storms,
      rng: rng,
    };
  }

  // Coastline radius of an island at a given angle, for collision and
  // for the renderer's jagged shore.
  function coastRadius(island, angle) {
    var bumps = island.bumps;
    var n = bumps.length;
    var t = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    var f = (t / (Math.PI * 2)) * n;
    var i = Math.floor(f) % n;
    var j = (i + 1) % n;
    return island.r * lerp(bumps[i], bumps[j], f - Math.floor(f));
  }

  // Push a ship out of any island it has run onto; returns true if it
  // touched land.
  function collide(ship) {
    var touched = false;
    for (var i = 0; i < SW_game.world.islands.length; i++) {
      var island = SW_game.world.islands[i];
      var d = distance(ship.x, ship.y, island.x, island.y);
      var coast = coastRadius(island, Math.atan2(ship.y - island.y, ship.x - island.x)) * 0.94;
      if (d < coast && d > 0.001) {
        var push = coast - d;
        ship.x += ((ship.x - island.x) / d) * push;
        ship.y += ((ship.y - island.y) / d) * push;
        touched = true;
      }
    }
    ship.x = clamp(ship.x, 30, SW_CONFIG.worldW - 30);
    ship.y = clamp(ship.y, 30, SW_CONFIG.worldH - 30);
    return touched;
  }

  function updateStorms(dt) {
    SW_game.world.storms.forEach(function (storm) {
      storm.x += storm.vx * dt;
      storm.y += storm.vy * dt;
      storm.phase += dt * 0.7;
      if (storm.x < storm.r || storm.x > SW_CONFIG.worldW - storm.r) storm.vx *= -1;
      if (storm.y < storm.r || storm.y > SW_CONFIG.worldH - storm.r) storm.vy *= -1;
      storm.x = clamp(storm.x, storm.r, SW_CONFIG.worldW - storm.r);
      storm.y = clamp(storm.y, storm.r, SW_CONFIG.worldH - storm.r);
    });
  }

  function inStorm(x, y) {
    var storms = SW_game.world.storms;
    for (var i = 0; i < storms.length; i++) {
      if (distance(x, y, storms[i].x, storms[i].y) < storms[i].r) return storms[i];
    }
    return null;
  }

  function nearestPort(x, y) {
    var best = null;
    var bestD = 1e9;
    SW_game.world.ports.forEach(function (port) {
      var d = distance(x, y, port.island.x, port.island.y) - port.island.r;
      if (d < bestD) { bestD = d; best = port; }
    });
    return { port: best, distance: bestD };
  }

  return {
    build: build,
    coastRadius: coastRadius,
    collide: collide,
    updateStorms: updateStorms,
    inStorm: inStorm,
    nearestPort: nearestPort,
  };
})();
