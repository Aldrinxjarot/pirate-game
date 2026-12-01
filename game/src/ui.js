// Saltwake — the paper side of the game: crew & cargo panel, the wind
// compass, harbour trading screens, banners and toasts.

var SW_ui = (function () {
  var els = {};
  var toastTimer = null;

  function grab() {
    ['hull-fill', 'sail-fill', 'gun-fill', 'hull-num', 'sail-num', 'gun-num',
     'stat-gold', 'stat-crew', 'stat-guns', 'stat-hold', 'cargo-list',
     'wind-text', 'wind-speed', 'port-name', 'toast', 'banner', 'banner-title',
     'banner-text', 'banner-button', 'port-screen', 'port-title', 'port-flavour',
     'port-table', 'port-actions'].forEach(function (id) {
      els[id] = document.getElementById(id);
    });
  }

  var windNames = [
    [0, 'North'], [1, 'Nor\'east'], [2, 'East'], [3, 'South\'east'],
    [4, 'South'], [5, 'South\'west'], [6, 'West'], [7, 'Nor\'west'],
  ];

  function windName(dx, dy) {
    // Name the quarter the wind blows FROM, as a sailor would.
    var a = Math.atan2(-dy, -dx);
    var idx = Math.round(((a + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8;
    var names = ['East', 'South\'east', 'South', 'South\'west', 'West', 'Nor\'west', 'North', 'Nor\'east'];
    return names[idx];
  }

  function drawCompass() {
    var c = document.getElementById('compass');
    var g = c.getContext('2d');
    g.clearRect(0, 0, 72, 72);
    g.strokeStyle = '#22303c';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(36, 36, 32, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#22303c';
    g.font = 'bold 10px Georgia';
    g.textAlign = 'center';
    g.fillText('N', 36, 13);
    g.fillText('S', 36, 68);
    g.fillText('W', 7, 40);
    g.fillText('E', 65, 40);
    // Wind arrow: points the way the wind blows.
    var wind = SW_game.wind;
    g.strokeStyle = '#2e6b7a';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(36 - wind.dx * 22, 36 - wind.dy * 22);
    g.lineTo(36 + wind.dx * 22, 36 + wind.dy * 22);
    g.stroke();
    g.fillStyle = '#2e6b7a';
    g.beginPath();
    g.arc(36 + wind.dx * 22, 36 + wind.dy * 22, 4, 0, Math.PI * 2);
    g.fill();
    // Your heading, a brass tick.
    var p = SW_game.player;
    g.strokeStyle = '#b98a2f';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(36, 36);
    g.lineTo(36 + Math.cos(p.heading) * 27, 36 + Math.sin(p.heading) * 27);
    g.stroke();
  }

  function refresh() {
    var p = SW_game.player;
    els['hull-fill'].style.width = (100 * p.hull / p.hullMax) + '%';
    els['hull-num'].textContent = String(Math.ceil(p.hull));
    els['sail-fill'].style.width = (sailAmount(p) * 100) + '%';
    els['sail-num'].textContent = SW_CONFIG.player.sailSteps[p.sail].replace(' sail', '');
    var gunPct = p.reload <= 0 ? 100 : 100 * (1 - p.reload / SW_combat.reloadSeconds());
    els['gun-fill'].style.width = gunPct + '%';
    els['gun-num'].textContent = p.reload <= 0 ? 'Ready' : 'Loading';
    els['stat-gold'].textContent = String(SW_game.gold);
    els['stat-crew'].textContent = String(SW_game.crew);
    els['stat-guns'].textContent = String(SW_game.guns);
    els['stat-hold'].textContent = SW_game.holdUsed() + ' / ' + SW_game.holdCap;

    var list = els['cargo-list'];
    list.innerHTML = '';
    var counts = {};
    SW_game.cargo.forEach(function (id) { counts[id] = (counts[id] || 0) + 1; });
    var ids = Object.keys(counts);
    if (!ids.length) {
      var li = document.createElement('li');
      li.className = 'empty';
      li.textContent = 'The hold is empty.';
      list.appendChild(li);
    }
    ids.forEach(function (id) {
      var li = document.createElement('li');
      var kind = SW_CONFIG.cargoKinds.filter(function (c) { return c.id === id; })[0];
      li.innerHTML = '<span>' + kind.name + '</span><span>× ' + counts[id] + '</span>';
      list.appendChild(li);
    });

    var point = pointOfSail(p.heading);
    els['wind-text'].firstChild.textContent = windName(SW_game.wind.dx, SW_game.wind.dy) + ' wind, ' +
      (SW_world.inStorm(p.x, p.y) ? 'storm force' : 'fresh') + ' ';
    els['wind-speed'].textContent = point.name + '.';
    var near = SW_world.nearestPort(p.x, p.y);
    els['port-name'].textContent = near.distance < 130 ? near.port.name + ' — press E to dock' : 'the open sea';
    drawCompass();
  }

  function toast(message, seconds) {
    els['toast'].textContent = message;
    els['toast'].classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els['toast'].classList.add('hidden'); }, (seconds || 3.4) * 1000);
  }

  function showBanner(title, text, button, onClick) {
    els['banner-title'].textContent = title;
    els['banner-text'].innerHTML = text;
    els['banner-button'].textContent = button;
    els['banner'].classList.remove('hidden');
    els['banner-button'].onclick = function () {
      els['banner'].classList.add('hidden');
      onClick();
    };
  }

  function hideBanner() {
    els['banner'].classList.add('hidden');
  }

  // ---- the port ledger: sell cargo, buy cargo, mend, hire, arm ----
  function openPort(port) {
    SW_game.mode = 'port';
    els['port-title'].textContent = port.name;
    els['port-flavour'].textContent = port.flavour + ' Your purse: ' + SW_game.gold + ' doubloons.';
    var rows = '';
    rows += '<tr><th>Ware</th><th class="num">Sell</th><th class="num">Buy</th><th></th><th></th></tr>';
    SW_CONFIG.cargoKinds.forEach(function (kind) {
      if (kind.id === 'treasure') return;
      var sell = Math.round(kind.sell * port.sellBonus);
      rows += '<tr><td>' + kind.name + ' (' + kind.size + ' hold)</td>' +
        '<td class="num">' + sell + '</td><td class="num">' + kind.buy + '</td>' +
        '<td><button data-sell="' + kind.id + '">Sell</button></td>' +
        '<td><button data-buy="' + kind.id + '">Buy</button></td></tr>';
    });
    var treasure = SW_CONFIG.cargoKinds[SW_CONFIG.cargoKinds.length - 1];
    rows += '<tr><td>' + treasure.name + ' (' + treasure.size + ' hold)</td>' +
      '<td class="num">' + Math.round(treasure.sell * port.sellBonus) + '</td><td class="num">—</td>' +
      '<td><button data-sell="treasure">Sell</button></td><td></td></tr>';
    rows += '<tr><td>Repair the hull (per point)</td><td class="num"></td><td class="num">' + SW_CONFIG.prices.repairPerPoint + '</td>' +
      '<td></td><td><button data-act="repair">Mend all</button></td></tr>';
    rows += '<tr><td>Hire a crew hand</td><td class="num"></td><td class="num">' + SW_CONFIG.prices.crewHire + '</td>' +
      '<td></td><td><button data-act="crew">Hire</button></td></tr>';
    rows += '<tr><td>Mount another cannon</td><td class="num"></td><td class="num">' + SW_CONFIG.prices.cannon + '</td>' +
      '<td></td><td><button data-act="cannon">Mount</button></td></tr>';
    rows += '<tr><td>Widen the hold (+4)</td><td class="num"></td><td class="num">' + SW_CONFIG.prices.holdUpgrade + '</td>' +
      '<td></td><td><button data-act="hold">Widen</button></td></tr>';
    rows += '<tr><td>Finer sails (+8% speed)</td><td class="num"></td><td class="num">' + SW_CONFIG.prices.sailUpgrade + '</td>' +
      '<td></td><td><button data-act="sails">Bend on</button></td></tr>';
    els['port-table'].innerHTML = rows;
    els['port-screen'].classList.remove('hidden');
    els['port-actions'].textContent = '';
    SW_audio.bell();

    els['port-table'].querySelectorAll('button').forEach(function (btn) {
      btn.addEventListener('click', function () {
        portTrade(port, btn);
        openPortRefresh(port);
      });
    });
  }

  function openPortRefresh(port) {
    els['port-flavour'].textContent = port.flavour + ' Your purse: ' + SW_game.gold + ' doubloons.';
    refresh();
  }

  function portTrade(port, btn) {
    var note = '';
    if (btn.dataset.sell) {
      var id = btn.dataset.sell;
      var idx = SW_game.cargo.indexOf(id);
      if (idx < 0) { note = 'None of that in the hold.'; }
      else {
        var kind = SW_CONFIG.cargoKinds.filter(function (c) { return c.id === id; })[0];
        var price = Math.round(kind.sell * port.sellBonus);
        SW_game.cargo.splice(idx, 1);
        SW_game.addGold(price);
        note = 'Sold ' + kind.name + ' for ' + price + '.';
        SW_audio.coin();
      }
    } else if (btn.dataset.buy) {
      var buyId = btn.dataset.buy;
      var buyKind = SW_CONFIG.cargoKinds.filter(function (c) { return c.id === buyId; })[0];
      if (SW_game.gold < buyKind.buy) note = 'Your purse is too light.';
      else if (!SW_game.addCargo(buyId)) note = 'No room in the hold.';
      else {
        SW_game.gold -= buyKind.buy;
        note = 'Bought ' + buyKind.name + ' for ' + buyKind.buy + '.';
        SW_audio.coin();
      }
    } else if (btn.dataset.act === 'repair') {
      var missing = Math.ceil(SW_game.player.hullMax - SW_game.player.hull);
      var cost = missing * SW_CONFIG.prices.repairPerPoint;
      if (missing <= 0) note = 'The hull is whole already.';
      else if (SW_game.gold < cost) note = 'Mending all of her costs ' + cost + '.';
      else {
        SW_game.gold -= cost;
        SW_game.player.hull = SW_game.player.hullMax;
        note = 'The shipwrights make her whole.';
        SW_audio.coin();
      }
    } else if (btn.dataset.act === 'crew') {
      if (SW_game.crew >= SW_CONFIG.player.crewMax) note = 'The berths are full.';
      else if (SW_game.gold < SW_CONFIG.prices.crewHire) note = 'No coin for another hand.';
      else {
        SW_game.gold -= SW_CONFIG.prices.crewHire;
        SW_game.crew += 1;
        note = 'A new hand signs the articles.';
        SW_audio.coin();
      }
    } else if (btn.dataset.act === 'cannon') {
      if (SW_game.guns >= SW_CONFIG.player.gunsMax) note = 'She can bear no more iron.';
      else if (SW_game.gold < SW_CONFIG.prices.cannon) note = 'Cannons are not cheap.';
      else {
        SW_game.gold -= SW_CONFIG.prices.cannon;
        SW_game.guns += 1;
        note = 'Another gun run out. She sits lower, and meaner.';
        SW_audio.coin();
      }
    } else if (btn.dataset.act === 'hold') {
      if (SW_game.holdCap >= SW_CONFIG.player.holdMax) note = 'The hold is as wide as she allows.';
      else if (SW_game.gold < SW_CONFIG.prices.holdUpgrade) note = 'Carpenters want paying.';
      else {
        SW_game.gold -= SW_CONFIG.prices.holdUpgrade;
        SW_game.holdCap += 4;
        note = 'The hold is widened by four.';
        SW_audio.coin();
      }
    } else if (btn.dataset.act === 'sails') {
      if (SW_game.sailUpgrades >= 3) note = 'Her canvas is already the finest on the coast.';
      else if (SW_game.gold < SW_CONFIG.prices.sailUpgrade) note = 'Sailcloth costs.';
      else {
        SW_game.gold -= SW_CONFIG.prices.sailUpgrade;
        SW_game.sailUpgrades += 1;
        note = 'New canvas bent on — she feels quicker already.';
        SW_audio.coin();
      }
    }
    els['port-actions'].textContent = note;
  }

  function closePort() {
    els['port-screen'].classList.add('hidden');
    SW_game.mode = 'sail';
  }

  function bindPortLeave() {
    document.getElementById('port-leave').addEventListener('click', closePort);
  }

  return {
    grab: grab,
    refresh: refresh,
    toast: toast,
    showBanner: showBanner,
    hideBanner: hideBanner,
    openPort: openPort,
    closePort: closePort,
    bindPortLeave: bindPortLeave,
  };
})();
