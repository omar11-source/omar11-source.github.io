/* LISAN journey map: positions the six level buttons as stations on the approved trail
   and adds the summit and start badges. The buttons keep their own labels, order and
   data-action, so every level still opens exactly as before. Presentation only. */
(function () {
  var NODES = { A1: [300, 498], A2: [100, 428], B1: [300, 358], B2: [100, 288], C1: [300, 218], C2: [100, 148] };
  var START = [100, 574];   /* trail endpoint inside the ع badge */
  var GOAL = [200, 104];    /* trail endpoint inside the Я badge */

  function code(btn) {
    var t = btn.querySelector('.path-text');
    var txt = (t ? t.textContent : '').split('\u00b7')[0];
    return (txt.match(/[ABC][12]/) || [''])[0];
  }

  /* one cubic per leg, control points at the vertical midpoint, which gives the
     alternating S-bends of the approved map */
  function trail(pts) {
    var d = 'M' + pts[0][0] + ' ' + pts[0][1];
    for (var i = 1; i < pts.length; i++) {
      var p = pts[i - 1], q = pts[i], my = (p[1] + q[1]) / 2;
      d += ' C' + p[0] + ' ' + my + ' ' + q[0] + ' ' + my + ' ' + q[0] + ' ' + q[1];
    }
    return d;
  }

  function el(cls, tag) {
    var n = document.createElement(tag || 'div');
    n.className = cls;
    return n;
  }

  function paint() {
    var stage = document.querySelector('#app .course-levels .unit-path');
    if (!stage || stage.querySelector('.journey-badge')) return;

    var pts = [START];
    var rows = [].slice.call(stage.querySelectorAll('.path-row'));
    var byCode = {};
    rows.forEach(function (b) {
      var c = code(b);
      byCode[c] = b;
      if (NODES[c]) b.style.setProperty('--jx', NODES[c][0]), b.style.setProperty('--jy', NODES[c][1]);
      if (!b.querySelector('.journey-caption')) {
        var cap = el('journey-caption', 'span');
        cap.textContent = '\u0645\u0633\u062a\u0648\u0649 ' + c;   /* مستوى <code> */
        b.appendChild(cap);
      }
    });
    /* walk the trail from the start badge up to the summit */
    ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].forEach(function (c) { if (NODES[c]) pts.push(NODES[c]); });
    pts.push(GOAL);

    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'journey-trail');
    svg.setAttribute('viewBox', '0 0 390 700');
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    svg.setAttribute('aria-hidden', 'true');
    var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', trail(pts));
    svg.appendChild(path);
    stage.insertBefore(svg, stage.firstChild);

    var goal = el('journey-badge journey-badge--goal');
    var g1 = el('journey-badge__glyph', 'span'); g1.textContent = '\u042F';   /* Я */
    goal.appendChild(g1);
    stage.insertBefore(goal, svg.nextSibling);

    var start = el('journey-badge journey-badge--start');
    var g2 = el('journey-badge__glyph', 'span'); g2.textContent = '\u0639';   /* ع */
    start.appendChild(g2);
    stage.appendChild(start);

    var chip = el('journey-chip', 'span');
    chip.textContent = '\u0627\u0644\u0628\u062f\u0627\u064a\u0629';           /* البداية */
    stage.appendChild(chip);
  }

  var timer = null;
  function schedule() {
    if (timer) return;
    timer = setTimeout(function () { timer = null; paint(); }, 60);
  }
  document.addEventListener('DOMContentLoaded', schedule);
  new MutationObserver(schedule).observe(document.getElementById('app') || document.body, { childList: true, subtree: true });
  if (document.readyState !== 'loading') schedule();
})();
