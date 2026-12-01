// Saltwake — keyboard helm and mouse gunnery, read once per frame.

var SW_input = (function () {
  var keys = {};
  var mouse = { x: 0, y: 0, down: false, clicked: false };
  var pressed = {};   // keys that went down this frame, consumed by main

  function bind(canvas, onAction) {
    window.addEventListener('keydown', function (ev) {
      if (ev.repeat) return;
      keys[ev.code] = true;
      pressed[ev.code] = true;
      if (ev.code === 'KeyE' || ev.code === 'KeyP' || ev.code === 'Enter' || ev.code === 'Space') {
        onAction(ev.code);
      }
      if (ev.code === 'Space' || ev.code.indexOf('Arrow') === 0) ev.preventDefault();
    });
    window.addEventListener('keyup', function (ev) {
      keys[ev.code] = false;
    });
    canvas.addEventListener('mousemove', function (ev) {
      var rect = canvas.getBoundingClientRect();
      mouse.x = (ev.clientX - rect.left) * (canvas.width / rect.width);
      mouse.y = (ev.clientY - rect.top) * (canvas.height / rect.height);
    });
    canvas.addEventListener('mousedown', function (ev) {
      mouse.down = true;
      mouse.clicked = true;
      ev.preventDefault();
    });
    window.addEventListener('mouseup', function () {
      mouse.down = false;
    });
    canvas.addEventListener('touchstart', function (ev) {
      var touch = ev.touches[0];
      var rect = canvas.getBoundingClientRect();
      mouse.x = (touch.clientX - rect.left) * (canvas.width / rect.width);
      mouse.y = (touch.clientY - rect.top) * (canvas.height / rect.height);
      mouse.clicked = true;
      ev.preventDefault();
    }, { passive: false });
  }

  function endFrame() {
    mouse.clicked = false;
    pressed = {};
  }

  return {
    bind: bind,
    endFrame: endFrame,
    keys: keys,
    mouse: mouse,
    wasPressed: function (code) { return !!pressed[code]; },
  };
})();
