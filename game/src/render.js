// Saltwake — the chart drawn live: parchment soundings and rhumb lines
// under a teal sea, jagged islands, ships with distinct silhouettes,
// the broadside's dashed arc, and a mariner's minimap in the corner.

var SW_render = (function () {
  var canvas = null;
  var ctx = null;

  function init(c) {
    canvas = c;
    ctx = c.getContext('2d');
  }

  function camera() {
    var p = SW_game.player;
    var cam = {
      x: clamp(p.x - SW_CONFIG.viewW / 2, 0, SW_CONFIG.worldW - SW_CONFIG.viewW),
      y: clamp(p.y - SW_CONFIG.viewH / 2, 0, SW_CONFIG.worldH - SW_CONFIG.viewH),
    };
    if (SW_game.shake > 0.2) {
      cam.x += (Math.random() - 0.5) * SW_game.shake;
      cam.y += (Math.random() - 0.5) * SW_game.shake;
    }
    return cam;
  }

  function drawSea(cam) {
    var grad = ctx.createLinearGradient(0, 0, 0, SW_CONFIG.viewH);
    grad.addColorStop(0, '#1d5568');
    grad.addColorStop(0.6, '#173f4e');
    grad.addColorStop(1, '#123340');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, SW_CONFIG.viewW, SW_CONFIG.viewH);

    // Chart grid: a line every 200 units, lettered like a portolan.
    ctx.strokeStyle = 'rgba(232, 217, 176, 0.13)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    var gx, gy;
    for (gx = Math.floor(cam.x / 200) * 200; gx < cam.x + SW_CONFIG.viewW; gx += 200) {
      ctx.moveTo(gx - cam.x, 0);
      ctx.lineTo(gx - cam.x, SW_CONFIG.viewH);
    }
    for (gy = Math.floor(cam.y / 200) * 200; gy < cam.y + SW_CONFIG.viewH; gy += 200) {
      ctx.moveTo(0, gy - cam.y);
      ctx.lineTo(SW_CONFIG.viewW, gy - cam.y);
    }
    ctx.stroke();

    // Depth soundings: small numbers scattered by a cell-seeded hand.
    ctx.fillStyle = 'rgba(232, 217, 176, 0.34)';
    ctx.font = '11px Georgia';
    for (var cx = Math.floor(cam.x / 260); cx <= Math.floor((cam.x + SW_CONFIG.viewW) / 260); cx++) {
      for (var cy = Math.floor(cam.y / 260); cy <= Math.floor((cam.y + SW_CONFIG.viewH) / 260); cy++) {
        var cell = makeRandom(cx * 7919 + cy * 104729 + 13);
        var sx = cx * 260 + cell.range(30, 220) - cam.x;
        var sy = cy * 260 + cell.range(30, 220) - cam.y;
        ctx.fillText(String(cell.int(3, 42)), sx, sy);
      }
    }

    // Swell: slow bright strokes that slide with the wind, never steering you.
    ctx.strokeStyle = 'rgba(238, 243, 230, 0.16)';
    ctx.lineWidth = 2;
    var t = SW_game.time;
    for (var i = 0; i < 26; i++) {
      var cellR = makeRandom(i * 331 + 7);
      var wx = ((cellR.range(0, SW_CONFIG.worldW) + t * 12 * SW_game.wind.dx - cam.x) % (SW_CONFIG.viewW + 80) + SW_CONFIG.viewW + 80) % (SW_CONFIG.viewW + 80) - 40;
      var wy = cellR.range(0, SW_CONFIG.viewH) + Math.sin(t * 0.9 + i) * 6;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.quadraticCurveTo(wx + 16, wy - 4, wx + 34, wy);
      ctx.stroke();
    }
  }

  function drawStorms(cam) {
    SW_game.world.storms.forEach(function (storm) {
      var x = storm.x - cam.x;
      var y = storm.y - cam.y;
      var grad = ctx.createRadialGradient(x, y, storm.r * 0.15, x, y, storm.r);
      grad.addColorStop(0, 'rgba(24, 28, 36, 0.66)');
      grad.addColorStop(0.75, 'rgba(24, 28, 36, 0.38)');
      grad.addColorStop(1, 'rgba(24, 28, 36, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, storm.r, 0, Math.PI * 2);
      ctx.fill();
      // Spiral arms turning with the storm.
      ctx.strokeStyle = 'rgba(220, 228, 235, 0.35)';
      ctx.lineWidth = 3;
      for (var arm = 0; arm < 3; arm++) {
        ctx.beginPath();
        for (var a = 0; a < 2.4; a += 0.3) {
          var r = 20 + a * storm.r * 0.3;
          var ang = storm.phase + arm * (Math.PI * 2 / 3) + a;
          var px = x + Math.cos(ang) * r;
          var py = y + Math.sin(ang) * r;
          if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
    });
  }

  function drawIsland(island, cam) {
    var x = island.x - cam.x;
    var y = island.y - cam.y;
    if (x < -island.r * 1.6 || y < -island.r * 1.6 || x > SW_CONFIG.viewW + island.r * 1.6 || y > SW_CONFIG.viewH + island.r * 1.6) return;

    function coastPath(scale) {
      ctx.beginPath();
      var steps = 28;
      for (var i = 0; i <= steps; i++) {
        var a = (i / steps) * Math.PI * 2;
        var r = SW_world.coastRadius(island, a) * scale;
        var px = x + Math.cos(a) * r;
        var py = y + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
    }

    // Shallows, then sand, then green.
    coastPath(1.14);
    ctx.fillStyle = 'rgba(126, 178, 184, 0.5)';
    ctx.fill();
    coastPath(1.0);
    ctx.fillStyle = '#d9c48f';
    ctx.fill();
    coastPath(0.82);
    ctx.fillStyle = island.kind === 'port' ? '#6d8a4f' : '#4a7c43';
    ctx.fill();

    // Palms: a trunk and a star of fronds.
    ctx.strokeStyle = '#3d5c33';
    ctx.lineWidth = 2;
    island.palms.forEach(function (palm) {
      var px = palm.x - cam.x;
      var py = palm.y - cam.y;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.quadraticCurveTo(px + palm.lean * 8, py - 6, px + palm.lean * 12, py - 11);
      ctx.stroke();
      ctx.beginPath();
      for (var f = 0; f < 5; f++) {
        var fa = -Math.PI / 2 + (f - 2) * 0.55;
        ctx.moveTo(px + palm.lean * 12, py - 11);
        ctx.quadraticCurveTo(
          px + palm.lean * 12 + Math.cos(fa) * 7, py - 11 + Math.sin(fa) * 7 - 2,
          px + palm.lean * 12 + Math.cos(fa) * 11, py - 11 + Math.sin(fa) * 11 + 3);
      }
      ctx.stroke();
    });

    if (island.kind === 'port') drawPort(island, x, y);

    // Island name, lettered on the chart.
    ctx.font = 'italic 15px Georgia';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(20, 16, 11, 0.75)';
    ctx.fillText(island.name, x + 1, y + island.r * 0.55 + 1);
    ctx.fillStyle = '#e8d9b0';
    ctx.fillText(island.name, x, y + island.r * 0.55);
    ctx.textAlign = 'left';
  }

  function drawPort(island, x, y) {
    // A cluster of harbour houses and a jetty on the island's heart.
    var rng = makeRandom(island.x * 3 + island.y);
    ctx.fillStyle = '#8a5a2b';
    for (var i = 0; i < 6; i++) {
      var hx = x + rng.range(-34, 34);
      var hy = y + rng.range(-26, 26);
      ctx.fillRect(hx - 8, hy - 6, 16, 12);
      ctx.fillStyle = '#5d3a1a';
      ctx.beginPath();
      ctx.moveTo(hx - 10, hy - 6);
      ctx.lineTo(hx, hy - 14);
      ctx.lineTo(hx + 10, hy - 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#8a5a2b';
    }
    ctx.strokeStyle = '#6d4520';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x, y + island.r * 0.5);
    ctx.lineTo(x, y + island.r * 0.95);
    ctx.stroke();
  }

  function drawTreasures(cam) {
    SW_game.world.treasures.forEach(function (spot) {
      if (spot.dug) return;
      var x = spot.x - cam.x;
      var y = spot.y - cam.y;
      var pulse = 1 + Math.sin(SW_game.time * 3) * 0.12;
      ctx.strokeStyle = '#9c3524';
      ctx.lineWidth = 4;
      var s = 11 * pulse;
      ctx.beginPath();
      ctx.moveTo(x - s, y - s); ctx.lineTo(x + s, y + s);
      ctx.moveTo(x + s, y - s); ctx.lineTo(x - s, y + s);
      ctx.stroke();
    });
  }

  function drawLoot(cam) {
    SW_combat.loot.forEach(function (item) {
      var x = item.x - cam.x;
      var y = item.y - cam.y + Math.sin(item.bob) * 3;
      if (item.kind === 'gold') {
        ctx.fillStyle = '#6d4520';
        ctx.fillRect(x - 10, y - 7, 20, 14);
        ctx.fillStyle = '#b98a2f';
        ctx.fillRect(x - 10, y - 7, 20, 5);
        ctx.fillStyle = '#e8c95a';
        ctx.fillRect(x - 2, y - 7, 4, 14);
      } else {
        ctx.fillStyle = '#8a5a2b';
        ctx.fillRect(x - 9, y - 8, 18, 16);
        ctx.strokeStyle = '#5d3a1a';
        ctx.lineWidth = 2;
        ctx.strokeRect(x - 9, y - 8, 18, 16);
        ctx.beginPath();
        ctx.moveTo(x - 9, y); ctx.lineTo(x + 9, y);
        ctx.stroke();
      }
    });
  }

  function drawShip(ship, cam) {
    var x = ship.x - cam.x;
    var y = ship.y - cam.y + Math.sin(ship.bobPhase) * 1.6;
    if (x < -80 || y < -80 || x > SW_CONFIG.viewW + 80 || y > SW_CONFIG.viewH + 80) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ship.heading);

    // Wake.
    if (Math.abs(ship.speed) > 8) {
      ctx.strokeStyle = 'rgba(238, 243, 230, 0.4)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-20, -7);
      ctx.quadraticCurveTo(-34 - Math.abs(ship.speed) * 0.3, -12, -46 - Math.abs(ship.speed) * 0.5, -15);
      ctx.moveTo(-20, 7);
      ctx.quadraticCurveTo(-34 - Math.abs(ship.speed) * 0.3, 12, -46 - Math.abs(ship.speed) * 0.5, 15);
      ctx.stroke();
    }

    // Hull: a pointed bow, a square stern.
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.quadraticCurveTo(14, -10, -6, -10);
    ctx.lineTo(-20, -8);
    ctx.quadraticCurveTo(-24, 0, -20, 8);
    ctx.lineTo(-6, 10);
    ctx.quadraticCurveTo(14, 10, 26, 0);
    ctx.closePath();
    ctx.fillStyle = ship.isPlayer ? '#5d3a1a' : '#3c3f45';
    ctx.fill();
    ctx.strokeStyle = ship.isPlayer ? '#b98a2f' : '#c8ccd2';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = ship.isPlayer ? '#8a5a2b' : '#565b63';
    ctx.fillRect(-18, -6, 34, 12);

    // Sails: two masts, canvas scaled by how much sail is set.
    var amount = sailAmount(ship);
    ctx.fillStyle = ship.isPlayer ? '#efe6cc' : '#e8e8e4';
    ctx.strokeStyle = 'rgba(90, 70, 40, 0.6)';
    ctx.lineWidth = 1;
    [[8, 15], [-8, 12]].forEach(function (mast) {
      var h = mast[1] * (0.25 + 0.75 * amount);
      ctx.beginPath();
      ctx.moveTo(mast[0], -h);
      ctx.lineTo(mast[0], h);
      ctx.lineTo(mast[0] - 7, h * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(mast[0] - 1, -h - 3, 2, h * 2 + 6);
    });

    // Flag: black for the Petrel, red for the king's sloops.
    ctx.fillStyle = ship.isPlayer ? '#14100b' : '#9c3524';
    ctx.beginPath();
    ctx.moveTo(-19, -14);
    ctx.lineTo(-8, -11.5);
    ctx.lineTo(-19, -9);
    ctx.closePath();
    ctx.fill();

    ctx.restore();

    // Hull bar over a hurt enemy.
    if (!ship.isPlayer && ship.hull < ship.hullMax) {
      ctx.fillStyle = 'rgba(20, 16, 11, 0.7)';
      ctx.fillRect(x - 22, y - 34, 44, 5);
      ctx.fillStyle = ship.hull > 15 ? '#7fae4c' : '#9c3524';
      ctx.fillRect(x - 21, y - 33, 42 * (ship.hull / ship.hullMax), 3);
    }
  }

  function drawAim(cam) {
    var player = SW_game.player;
    if (SW_game.mode !== 'sail') return;
    var mouse = SW_input.mouse;
    var tx = mouse.x + cam.x;
    var ty = mouse.y + cam.y;
    var d = distance(player.x, player.y, tx, ty);
    if (d > SW_CONFIG.combat.range) {
      var s = SW_CONFIG.combat.range / d;
      tx = player.x + (tx - player.x) * s;
      ty = player.y + (ty - player.y) * s;
    }
    var ready = player.reload <= 0;
    ctx.strokeStyle = ready ? 'rgba(232, 201, 90, 0.85)' : 'rgba(232, 217, 176, 0.35)';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    for (var t = 0; t <= 1.001; t += 0.05) {
      var p = SW_combat.arcPoint(player.x, player.y, tx, ty, t);
      if (t === 0) ctx.moveTo(p.x - cam.x, p.y - cam.y);
      else ctx.lineTo(p.x - cam.x, p.y - cam.y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    // Target ring on the water.
    ctx.strokeStyle = ready ? 'rgba(232, 201, 90, 0.9)' : 'rgba(232, 217, 176, 0.4)';
    ctx.beginPath();
    ctx.arc(tx - cam.x, ty - cam.y, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(tx - cam.x - 18, ty - cam.y); ctx.lineTo(tx - cam.x + 18, ty - cam.y);
    ctx.moveTo(tx - cam.x, ty - cam.y - 18); ctx.lineTo(tx - cam.x, ty - cam.y + 18);
    ctx.stroke();
  }

  function drawBallsAndParticles(cam) {
    SW_combat.balls.forEach(function (ball) {
      if (ball.t < 0) return;
      var p = SW_combat.arcPoint(ball.fromX, ball.fromY, ball.toX, ball.toY, clamp(ball.t, 0, 1));
      ctx.fillStyle = 'rgba(20, 16, 11, 0.35)';
      ctx.beginPath();
      ctx.arc(p.x - cam.x + 5, p.y - cam.y + 7, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#14100b';
      ctx.beginPath();
      ctx.arc(p.x - cam.x, p.y - cam.y, 4, 0, Math.PI * 2);
      ctx.fill();
    });
    SW_combat.particles.forEach(function (p) {
      var a = 1 - p.life / p.maxLife;
      var x = p.x - cam.x;
      var y = p.y - cam.y;
      if (p.kind === 'splash') ctx.fillStyle = 'rgba(238, 243, 230,' + (0.75 * a) + ')';
      else if (p.kind === 'smoke') ctx.fillStyle = 'rgba(60, 58, 54,' + (0.4 * a) + ')';
      else if (p.kind === 'debris') ctx.fillStyle = 'rgba(122, 75, 33,' + a + ')';
      else ctx.fillStyle = 'rgba(232, 201, 90,' + a + ')';
      ctx.beginPath();
      ctx.arc(x, y, p.size * (p.kind === 'smoke' ? 1 + p.life : 1), 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // Enemy sails on the horizon: an edge marker with a white sail glyph
  // for every foe beyond the view.
  function drawHorizonMarkers(cam) {
    SW_game.enemies.forEach(function (enemy) {
      if (enemy.sunk) return;
      var x = enemy.x - cam.x;
      var y = enemy.y - cam.y;
      if (x > -20 && x < SW_CONFIG.viewW + 20 && y > -20 && y < SW_CONFIG.viewH + 20) return;
      var cx = clamp(x, 26, SW_CONFIG.viewW - 26);
      var cy = clamp(y, 26, SW_CONFIG.viewH - 26);
      ctx.fillStyle = 'rgba(20, 16, 11, 0.65)';
      ctx.beginPath();
      ctx.arc(cx, cy, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8e8e4';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 8);
      ctx.lineTo(cx, cy + 6);
      ctx.lineTo(cx + 7, cy + 6);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#9c3524';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 2, cy + 9);
      ctx.lineTo(cx + 2, cy + 9);
      ctx.stroke();
    });
  }

  function drawCompassRose(x, y, r) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = 'rgba(232, 217, 176, 0.5)';
    ctx.fillStyle = 'rgba(232, 217, 176, 0.5)';
    for (var i = 0; i < 8; i++) {
      var a = (i / 8) * Math.PI * 2;
      var len = i % 2 === 0 ? r : r * 0.55;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(Math.cos(a) * len, Math.sin(a) * len, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.font = 'bold 13px Georgia';
    ctx.textAlign = 'center';
    ctx.fillText('N', 0, -r - 4);
    ctx.restore();
  }

  function drawMinimap(cam) {
    var w = 168;
    var h = 116;
    var x0 = 14;
    var y0 = SW_CONFIG.viewH - h - 14;
    var sx = w / SW_CONFIG.worldW;
    var sy = h / SW_CONFIG.worldH;
    ctx.fillStyle = 'rgba(232, 217, 176, 0.88)';
    ctx.fillRect(x0, y0, w, h);
    ctx.strokeStyle = '#b98a2f';
    ctx.lineWidth = 2;
    ctx.strokeRect(x0, y0, w, h);
    SW_game.world.islands.forEach(function (island) {
      ctx.fillStyle = island.kind === 'port' ? '#6d8a4f' : '#4a7c43';
      ctx.beginPath();
      ctx.arc(x0 + island.x * sx, y0 + island.y * sy, Math.max(3, island.r * sx), 0, Math.PI * 2);
      ctx.fill();
    });
    SW_game.world.storms.forEach(function (storm) {
      ctx.fillStyle = 'rgba(24, 28, 36, 0.4)';
      ctx.beginPath();
      ctx.arc(x0 + storm.x * sx, y0 + storm.y * sy, storm.r * sx, 0, Math.PI * 2);
      ctx.fill();
    });
    SW_game.enemies.forEach(function (enemy) {
      if (enemy.sunk) return;
      ctx.fillStyle = '#9c3524';
      ctx.fillRect(x0 + enemy.x * sx - 2, y0 + enemy.y * sy - 2, 4, 4);
    });
    var p = SW_game.player;
    ctx.fillStyle = '#14100b';
    ctx.beginPath();
    ctx.arc(x0 + p.x * sx, y0 + p.y * sy, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20, 16, 11, 0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x0 + cam.x * sx, y0 + cam.y * sy, SW_CONFIG.viewW * sx, SW_CONFIG.viewH * sy);
  }

  function draw() {
    var cam = camera();
    drawSea(cam);
    drawStorms(cam);
    SW_game.world.islands.forEach(function (island) { drawIsland(island, cam); });
    drawTreasures(cam);
    drawLoot(cam);
    SW_game.enemies.forEach(function (enemy) { if (!enemy.sunk) drawShip(enemy, cam); });
    drawShip(SW_game.player, cam);
    drawAim(cam);
    drawBallsAndParticles(cam);
    drawHorizonMarkers(cam);
    drawCompassRose(946, 76, 30);
    drawMinimap(cam);
    // Vignette.
    var grad = ctx.createRadialGradient(508, 400, 420, 508, 400, 780);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(6, 14, 18, 0.42)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, SW_CONFIG.viewW, SW_CONFIG.viewH);
  }

  return { init: init, draw: draw, camera: camera };
})();
