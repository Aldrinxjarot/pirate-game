// Saltwake — gunnery: broadsides flown along a drawn arc, splashes,
// smoke, and the loot a sinking ship leaves behind.

var SW_combat = (function () {
  var balls = [];
  var particles = [];
  var loot = [];

  function reloadSeconds() {
    return SW_CONFIG.combat.reloadBase * (10 / (SW_game.crew + 2));
  }

  // The arc a broadside will fly: a shallow bow over the water from the
  // ship's side to the aim point. The renderer draws it dashed; the
  // balls follow it exactly.
  function arcPoint(fromX, fromY, toX, toY, t) {
    var bow = distance(fromX, fromY, toX, toY) * 0.12;
    var mx = (fromX + toX) / 2;
    var my = (fromY + toY) / 2;
    var dx = toX - fromX;
    var dy = toY - fromY;
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    var cx = mx + (-dy / len) * bow;
    var cy = my + (dx / len) * bow;
    var a = (1 - t) * (1 - t);
    var b = 2 * (1 - t) * t;
    var c = t * t;
    return {
      x: a * fromX + b * cx + c * toX,
      y: a * fromY + b * cy + c * toY,
    };
  }

  function spawnVolley(ship, targetX, targetY, count) {
    var d = distance(ship.x, ship.y, targetX, targetY);
    var flight = clamp(d / SW_CONFIG.combat.ballSpeed, 0.25, 1.1);
    for (var i = 0; i < count; i++) {
      var spread = ship.isPlayer ? 15 : 26;
      balls.push({
        fromX: ship.x, fromY: ship.y,
        toX: targetX + (Math.random() - 0.5) * spread * 2,
        toY: targetY + (Math.random() - 0.5) * spread * 2,
        t: -i * 0.045,           // a rolling broadside, not one clump
        flight: flight,
        fromPlayer: ship.isPlayer,
      });
    }
    if (ship.isPlayer) {
      ship.reload = reloadSeconds();
      SW_audio.boom();
      burst(ship.x, ship.y, 'smoke', 10, 40);
    } else if (d < 700) {
      SW_audio.boom();
    }
  }

  function burst(x, y, kind, count, speed) {
    for (var i = 0; i < count; i++) {
      var a = Math.random() * Math.PI * 2;
      var s = Math.random() * speed;
      particles.push({
        x: x, y: y,
        vx: Math.cos(a) * s, vy: Math.sin(a) * s - (kind === 'splash' ? 22 : 0),
        life: 0, maxLife: 0.5 + Math.random() * 0.7,
        kind: kind,
        size: 2 + Math.random() * (kind === 'smoke' ? 9 : 4),
      });
    }
  }

  function resolveBall(ball) {
    var targets = ball.fromPlayer ? SW_game.enemies : [SW_game.player];
    var struck = null;
    for (var i = 0; i < targets.length; i++) {
      var target = targets[i];
      if (target.sunk) continue;
      if (distance(ball.toX, ball.toY, target.x, target.y) < 36) { struck = target; break; }
    }
    if (struck) {
      var dmg = SW_game.world.rng.range(SW_CONFIG.combat.ballDamage[0], SW_CONFIG.combat.ballDamage[1]);
      struck.hull -= dmg;
      burst(ball.toX, ball.toY, 'debris', 8, 70);
      burst(ball.toX, ball.toY, 'spark', 5, 90);
      SW_audio.hit();
      if (struck.isPlayer) {
        SW_game.damagePlayer(0, null); // refresh the panel after the hit
        SW_game.shake = Math.min(7, SW_game.shake + 3);
      } else if (struck.hull <= 0) {
        sinkShip(struck);
      }
    } else {
      burst(ball.toX, ball.toY, 'splash', 7, 30);
      SW_audio.splash();
    }
  }

  function sinkShip(enemy) {
    enemy.sunk = true;
    enemy.hull = 0;
    burst(enemy.x, enemy.y, 'debris', 22, 90);
    burst(enemy.x, enemy.y, 'smoke', 16, 30);
    burst(enemy.x, enemy.y, 'splash', 18, 55);
    SW_audio.boom();
    SW_game.toast('The sloop goes down! Her strongbox floats free.');
    loot.push({
      x: enemy.x + 18, y: enemy.y + 8,
      kind: 'gold', amount: SW_game.world.rng.int(25, 65), bob: Math.random() * 6,
    });
    if (SW_game.world.rng.chance(0.6)) {
      var kind = SW_game.world.rng.pick(SW_CONFIG.cargoKinds.filter(function (c) { return c.id !== 'treasure'; }));
      loot.push({
        x: enemy.x - 22, y: enemy.y - 12,
        kind: 'cargo', cargoId: kind.id, bob: Math.random() * 6,
      });
    }
    SW_game.scheduleRespawn(enemy);
  }

  function update(dt) {
    var i;
    for (i = balls.length - 1; i >= 0; i--) {
      var ball = balls[i];
      ball.t += dt / ball.flight;
      if (ball.t >= 1) {
        resolveBall(ball);
        balls.splice(i, 1);
      }
    }
    for (i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.kind === 'splash' ? 60 : -12) * dt;
      if (p.life >= p.maxLife) particles.splice(i, 1);
    }
    // Floating loot: sail over it to haul it aboard.
    var player = SW_game.player;
    for (i = loot.length - 1; i >= 0; i--) {
      var item = loot[i];
      item.bob += dt * 2;
      if (distance(item.x, item.y, player.x, player.y) < 40) {
        if (item.kind === 'gold') {
          SW_game.addGold(item.amount);
          SW_game.toast('Fished up a strongbox: +' + item.amount + ' doubloons.');
          SW_audio.coin();
          loot.splice(i, 1);
        } else if (SW_game.addCargo(item.cargoId)) {
          SW_game.toast('Hauled aboard: ' + SW_game.cargoName(item.cargoId) + '.');
          SW_audio.coin();
          loot.splice(i, 1);
        } else {
          SW_game.toast('Your hold is full — no room for more cargo.');
        }
      }
    }
  }

  return {
    balls: balls,
    particles: particles,
    loot: loot,
    arcPoint: arcPoint,
    spawnVolley: spawnVolley,
    burst: burst,
    update: update,
    reloadSeconds: reloadSeconds,
  };
})();
