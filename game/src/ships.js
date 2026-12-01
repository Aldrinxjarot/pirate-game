// Saltwake — ships and seamanship: the sailing model (wind, points of
// sail, cargo weight) and the king's sloops that hunt you.

function makeShip(x, y, heading, isPlayer) {
  return {
    x: x, y: y, heading: heading,
    speed: 0,
    sail: 2,                 // index into SW_CONFIG.player.sailSteps
    hull: isPlayer ? SW_CONFIG.player.hullMax : SW_CONFIG.enemy.hull,
    hullMax: isPlayer ? SW_CONFIG.player.hullMax : SW_CONFIG.enemy.hull,
    reload: 0,
    isPlayer: isPlayer,
    name: isPlayer ? 'Petrel' : 'King\'s sloop',
    state: 'patrol',
    waypoint: null,
    fireCooldown: 0,
    bobPhase: Math.random() * Math.PI * 2,
    sunk: false,
  };
}

// How well a heading draws on the wind: 0 in irons, 1 on a broad reach.
function pointOfSail(heading) {
  var wind = SW_game.wind;
  var towardSource = Math.atan2(-wind.dy, -wind.dx);
  var angle = Math.abs(angleDelta(heading, towardSource));
  var table = SW_CONFIG.pointsOfSail;
  for (var i = 0; i < table.length; i++) {
    if (angle <= table[i].maxAngle) return table[i];
  }
  return table[table.length - 1];
}

function sailAmount(ship) {
  return [0.22, 0.62, 1.0][ship.sail];
}

// Cargo and guns make a ship wallow: a full hold costs a fifth of her way.
function weightFactor(ship) {
  if (!ship.isPlayer) return 1;
  var fullness = SW_game.holdUsed() / SW_CONFIG.player.holdMax;
  var gunWeight = Math.max(0, SW_game.guns - SW_CONFIG.player.gunsStart) * 0.012;
  return 1 - 0.2 * fullness - gunWeight;
}

function topSpeed(ship) {
  var base = ship.isPlayer ? 86 : SW_CONFIG.enemy.speed * 1.7;
  var sailBonus = ship.isPlayer ? 1 + SW_game.sailUpgrades * 0.08 : 1;
  return base * sailBonus;
}

function stepShip(ship, dt, helm, sailTarget) {
  var wind = SW_game.wind;
  var point = pointOfSail(ship.heading);
  var inStormNow = SW_world.inStorm(ship.x, ship.y);
  var windPower = wind.speed * (inStormNow ? SW_CONFIG.storm.windBoost : 1);

  if (sailTarget !== null && sailTarget !== undefined) ship.sail = sailTarget;

  // Helm: a ship answers slower at low speed and with a short crew.
  var crewFactor = ship.isPlayer
    ? 0.75 + 0.5 * (SW_game.crew / SW_CONFIG.player.crewMax)
    : 1;
  var wayOn = clamp(Math.abs(ship.speed) / 30, 0.25, 1);
  ship.heading += helm * SW_CONFIG.player.turnRate * crewFactor * wayOn * dt;
  ship.heading = Math.atan2(Math.sin(ship.heading), Math.cos(ship.heading));

  var target = topSpeed(ship) * sailAmount(ship) * point.factor * windPower * weightFactor(ship);
  var accel = SW_CONFIG.player.accel * (0.4 + 0.6 * point.factor);
  if (ship.speed < target) ship.speed = Math.min(target, ship.speed + accel * dt);
  else ship.speed = Math.max(target, ship.speed - SW_CONFIG.player.drag * 22 * dt);

  ship.x += Math.cos(ship.heading) * ship.speed * dt;
  ship.y += Math.sin(ship.heading) * ship.speed * dt;
  ship.bobPhase += dt * (1.2 + Math.abs(ship.speed) * 0.02);

  if (SW_world.collide(ship)) {
    ship.speed *= 0.55;
    if (ship.isPlayer && Math.abs(ship.speed) > 20) {
      SW_game.damagePlayer(0.4, 'You scrape the reef!');
    }
  }

  if (inStormNow && ship.isPlayer) {
    SW_game.damagePlayer(SW_CONFIG.storm.damagePerSecond * dt, null);
    if (Math.random() < dt * 0.5) SW_game.toast('The storm claws at the rigging!');
  }
  if (ship.reload > 0) ship.reload -= dt;
}

function updatePlayer(dt) {
  var ship = SW_game.player;
  var keys = SW_input.keys;
  var helm = 0;
  if (keys['KeyA'] || keys['ArrowLeft']) helm -= 1;
  if (keys['KeyD'] || keys['ArrowRight']) helm += 1;

  if (SW_input.wasPressed('KeyW') || SW_input.wasPressed('ArrowUp')) {
    ship.sail = Math.min(2, ship.sail + 1);
  }
  if (SW_input.wasPressed('KeyS') || SW_input.wasPressed('ArrowDown')) {
    ship.sail = Math.max(0, ship.sail - 1);
  }
  stepShip(ship, dt, helm, null);
}

// The king's sloops: patrol between waypoints, give chase when you are
// sighted, run when their hull is stove in.
function updateEnemies(dt) {
  var player = SW_game.player;
  SW_game.enemies.forEach(function (enemy) {
    if (enemy.sunk) return;
    var d = distance(enemy.x, enemy.y, player.x, player.y);

    if (enemy.hull <= SW_CONFIG.enemy.fleeAtHull && enemy.state !== 'flee') {
      enemy.state = 'flee';
      SW_game.toast('The sloop strikes her colours and runs!');
    } else if (d < SW_CONFIG.enemy.aggroRange && enemy.state === 'patrol') {
      enemy.state = 'chase';
      SW_game.toast('A king\'s sloop bears down on you!');
      SW_audio.bell();
    } else if (d > SW_CONFIG.enemy.aggroRange * 1.5 && enemy.state === 'chase') {
      enemy.state = 'patrol';
      enemy.waypoint = null;
    }

    var targetHeading;
    var wantSail = 2;
    if (enemy.state === 'chase') {
      // Keep a firing distance, off the player's beam.
      var bearing = Math.atan2(player.y - enemy.y, player.x - enemy.x);
      var standoff = d > 240 ? bearing : bearing + Math.PI / 2.2;
      targetHeading = standoff;
    } else if (enemy.state === 'flee') {
      targetHeading = Math.atan2(enemy.y - player.y, enemy.x - player.x);
    } else {
      if (!enemy.waypoint || distance(enemy.x, enemy.y, enemy.waypoint.x, enemy.waypoint.y) < 90) {
        enemy.waypoint = {
          x: SW_game.world.rng.range(300, SW_CONFIG.worldW - 300),
          y: SW_game.world.rng.range(300, SW_CONFIG.worldH - 300),
        };
      }
      targetHeading = Math.atan2(enemy.waypoint.y - enemy.y, enemy.waypoint.x - enemy.x);
      wantSail = 1;
    }

    var turn = clamp(angleDelta(enemy.heading, targetHeading), -1, 1);
    stepShip(enemy, dt, turn, wantSail);

    // Gunnery: fire a broadside when the player is in range and roughly
    // abeam, leading the shot a little.
    enemy.fireCooldown -= dt;
    if (enemy.state === 'chase' && d < SW_CONFIG.combat.enemyRange && enemy.fireCooldown <= 0) {
      var lead = clamp(d / SW_CONFIG.combat.ballSpeed, 0, 0.8);
      var tx = player.x + Math.cos(player.heading) * player.speed * lead;
      var ty = player.y + Math.sin(player.heading) * player.speed * lead;
      SW_combat.spawnVolley(enemy, tx, ty, 3);
      enemy.fireCooldown = SW_CONFIG.combat.enemyReload * (0.85 + Math.random() * 0.4);
    }
  });

  // Ships push each other off rather than overlap.
  var all = [SW_game.player].concat(SW_game.enemies.filter(function (e) { return !e.sunk; }));
  for (var i = 0; i < all.length; i++) {
    for (var j = i + 1; j < all.length; j++) {
      var a = all[i];
      var b = all[j];
      var d2 = distance(a.x, a.y, b.x, b.y);
      if (d2 < 52 && d2 > 0.01) {
        var push = (52 - d2) / 2;
        var ux = (b.x - a.x) / d2;
        var uy = (b.y - a.y) / d2;
        a.x -= ux * push; a.y -= uy * push;
        b.x += ux * push; b.y += uy * push;
      }
    }
  }
}
