// Saltwake — the game itself: state, the wind's moods, digging,
// docking, winning and sinking, and the frame loop that ties it together.

var SW_game = {
  mode: 'title',
  time: 0,
  gold: 25,
  crew: SW_CONFIG.player.crewStart,
  guns: SW_CONFIG.player.gunsStart,
  cargo: [],
  holdCap: SW_CONFIG.player.holdStart,
  sailUpgrades: 0,
  shake: 0,
  wind: { dx: 0.83, dy: 0.55, speed: 1.0, nextShift: 18 },
  world: null,
  player: null,
  enemies: [],
  uiClock: 0,
  stormToastAt: 0,

  toast: function (msg, seconds) { SW_ui.toast(msg, seconds); },

  holdUsed: function () {
    return SW_game.cargo.reduce(function (sum, id) {
      var kind = SW_CONFIG.cargoKinds.filter(function (c) { return c.id === id; })[0];
      return sum + kind.size;
    }, 0);
  },

  cargoName: function (id) {
    return SW_CONFIG.cargoKinds.filter(function (c) { return c.id === id; })[0].name;
  },

  addGold: function (n) {
    SW_game.gold += n;
    if (SW_game.gold >= SW_CONFIG.goalGold && SW_game.mode === 'sail') {
      SW_game.mode = 'won';
      SW_ui.showBanner(
        'THE SALTWAKE IS YOURS',
        'One thousand doubloons, counted twice and buried nowhere. ' +
        'Ports will fly your flag, the king\'s sloops will give you the horizon, ' +
        'and the chart is yours to redraw.<br><br>Final tally: <b>' + SW_game.gold +
        ' doubloons</b>, ' + SW_game.crew + ' hands, ' + SW_game.guns + ' guns.',
        'Sail again',
        function () { startRun(); });
    }
  },

  addCargo: function (id) {
    var kind = SW_CONFIG.cargoKinds.filter(function (c) { return c.id === id; })[0];
    if (SW_game.holdUsed() + kind.size > SW_game.holdCap) return false;
    SW_game.cargo.push(id);
    return true;
  },

  damagePlayer: function (amount, msg) {
    var p = SW_game.player;
    if (amount > 0) {
      p.hull -= amount;
      if (msg && SW_game.time - SW_game.stormToastAt > 4) {
        SW_game.stormToastAt = SW_game.time;
        SW_ui.toast(msg);
      }
    }
    if (p.hull <= 0 && SW_game.mode === 'sail') {
      p.hull = 0;
      SW_game.mode = 'lost';
      SW_combat.burst(p.x, p.y, 'debris', 26, 90);
      SW_combat.burst(p.x, p.y, 'splash', 20, 60);
      SW_audio.boom();
      SW_ui.showBanner(
        'DOWN TO DAVY JONES',
        'The Petrel breaks up under you. The sea keeps the gold, the cargo ' +
        'and the chart — but a pirate\'s story is only ever one ship long.<br><br>' +
        'You held <b>' + SW_game.gold + ' doubloons</b> when she went down.',
        'Try another ship',
        function () { startRun(); });
    }
  },

  scheduleRespawn: function (enemy) {
    enemy.respawnAt = SW_game.time + 25;
  },
};

function startRun() {
  var seed = 20261130;
  SW_game.world = SW_world.build(seed);
  SW_game.gold = 25;
  SW_game.crew = SW_CONFIG.player.crewStart;
  SW_game.guns = SW_CONFIG.player.gunsStart;
  SW_game.cargo = [];
  SW_game.holdCap = SW_CONFIG.player.holdStart;
  SW_game.sailUpgrades = 0;
  SW_game.time = 0;
  SW_game.shake = 0;

  // Start in Tortuga's roads, well south of the island, canvas full.
  SW_game.player = makeShip(430, 2085, -0.5, true);
  SW_game.player.sail = 2;

  var rng = SW_game.world.rng;
  SW_game.enemies = [];
  var spawns = [
    { x: 1500, y: 900 }, { x: 2300, y: 1250 },
    { x: 1150, y: 1650 }, { x: 2650, y: 700 },
  ];
  spawns.forEach(function (s) {
    var e = makeShip(s.x + rng.range(-80, 80), s.y + rng.range(-80, 80), rng.range(0, Math.PI * 2), false);
    e.respawnAt = 0;
    SW_game.enemies.push(e);
  });

  // The opening wind is a fair one: on the quarter, so a new captain
  // feels her fly before the veering starts.
  var windAngle = SW_game.player.heading - 0.94;
  SW_game.wind.dx = Math.cos(windAngle);
  SW_game.wind.dy = Math.sin(windAngle);
  SW_game.wind.speed = 1.0;
  SW_game.wind.nextShift = rng.range(SW_CONFIG.wind.shiftEvery[0], SW_CONFIG.wind.shiftEvery[1]);

  SW_game.mode = 'sail';
  SW_ui.refresh();
}

function updateWind(dt) {
  var wind = SW_game.wind;
  wind.nextShift -= dt;
  if (wind.nextShift <= 0) {
    var rng = SW_game.world.rng;
    var angle = Math.atan2(wind.dy, wind.dx) + rng.range(-SW_CONFIG.wind.shiftAmount, SW_CONFIG.wind.shiftAmount);
    wind.dx = Math.cos(angle);
    wind.dy = Math.sin(angle);
    wind.speed = rng.range(0.85, 1.18);
    wind.nextShift = rng.range(SW_CONFIG.wind.shiftEvery[0], SW_CONFIG.wind.shiftEvery[1]);
    SW_ui.toast('The wind veers — trim your sails!');
  }
}

function reviveEnemies() {
  SW_game.enemies.forEach(function (enemy) {
    if (enemy.sunk && SW_game.time >= enemy.respawnAt) {
      var rng = SW_game.world.rng;
      enemy.x = rng.range(900, 2400);
      enemy.y = rng.range(500, 1700);
      enemy.hull = enemy.hullMax;
      enemy.sunk = false;
      enemy.state = 'patrol';
      enemy.waypoint = null;
      SW_ui.toast('A fresh sail on the horizon — another king\'s sloop.');
    }
  });
}

// The E key: dig where the X is, or dock where the harbour is.
function onAction(code) {
  SW_audio.ensure();
  if (SW_game.mode === 'port') {
    if (code === 'KeyE' || code === 'KeyP') SW_ui.closePort();
    return;
  }
  if (SW_game.mode !== 'sail') return;
  var p = SW_game.player;

  if (code === 'KeyE' || code === 'KeyP') {
    var near = SW_world.nearestPort(p.x, p.y);
    if (near.distance < 130) {
      SW_ui.openPort(near.port);
      return;
    }
    if (code === 'KeyP') {
      SW_ui.toast('No harbour in reach — make for Tortuga or Port Royal.');
      return;
    }
    // Digging: an undug X within reach of the shore.
    for (var i = 0; i < SW_game.world.treasures.length; i++) {
      var spot = SW_game.world.treasures[i];
      if (!spot.dug && distance(p.x, p.y, spot.x, spot.y) < 95) {
        if (SW_game.addCargo('treasure')) {
          spot.dug = true;
          spot.respawnAt = SW_game.time + 90;
          SW_audio.dig();
          SW_ui.toast('The spade strikes a chest! Dug-up treasure aboard.');
        } else {
          SW_ui.toast('A chest lies here, but your hold is full.');
        }
        return;
      }
    }
    SW_ui.toast('Nothing to dig here — hunt the red X on a wild island.');
  }
}

function reviveTreasures() {
  SW_game.world.treasures.forEach(function (spot) {
    if (spot.dug && SW_game.time >= spot.respawnAt) {
      spot.dug = false;
    }
  });
}

function fireBroadside() {
  var p = SW_game.player;
  if (SW_game.mode !== 'sail' || p.reload > 0) return;
  var cam = SW_render.camera();
  var tx = SW_input.mouse.x + cam.x;
  var ty = SW_input.mouse.y + cam.y;
  var d = distance(p.x, p.y, tx, ty);
  if (d > SW_CONFIG.combat.range) {
    var s = SW_CONFIG.combat.range / d;
    tx = p.x + (tx - p.x) * s;
    ty = p.y + (ty - p.y) * s;
  }
  SW_combat.spawnVolley(p, tx, ty, SW_game.guns);
}

var lastStamp = 0;
function frame(stamp) {
  requestAnimationFrame(frame);
  var dt = Math.min(0.05, (stamp - lastStamp) / 1000 || 0.016);
  lastStamp = stamp;

  if (SW_game.mode === 'sail') {
    SW_game.time += dt;
    updateWind(dt);
    SW_world.updateStorms(dt);
    updatePlayer(dt);
    updateEnemies(dt);
    reviveEnemies();
    reviveTreasures();
    SW_combat.update(dt);
    if (SW_input.mouse.clicked) fireBroadside();
    if (SW_game.shake > 0) SW_game.shake = Math.max(0, SW_game.shake - dt * 9);
    SW_game.uiClock -= dt;
    if (SW_game.uiClock <= 0) {
      SW_game.uiClock = 0.15;
      SW_ui.refresh();
    }
  }
  SW_render.draw();
  SW_input.endFrame();
}

function boot() {
  var canvas = document.getElementById('sea');
  SW_render.init(canvas);
  SW_ui.grab();
  SW_ui.bindPortLeave();
  SW_input.bind(canvas, onAction);
  document.getElementById('port-leave').addEventListener('click', function () { SW_audio.ensure(); });
  startRun();
  SW_game.mode = 'title';
  SW_ui.showBanner(
    'SALTWAKE',
    'A pirate\'s chart, drawn live. Sail the sloop <em>Petrel</em> out of Tortuga: ' +
    'mind the wind, dig where the red X lies, trade rum and silk between ports, ' +
    'and send the king\'s sloops to the bottom.<br><br>' +
    '<b>W/S</b> set sails · <b>A/D</b> work the helm · <b>mouse</b> aims the broadside, <b>click</b> fires · ' +
    '<b>E</b> digs or docks · <b>P</b> opens the port ledger.<br><br>' +
    'Amass <b>1,000 doubloons</b> and the Saltwake is yours.',
    'Set sail',
    function () { SW_game.mode = 'sail'; SW_audio.bell(); });
  requestAnimationFrame(frame);
}

window.SW_game = SW_game;
window.addEventListener('load', boot);
