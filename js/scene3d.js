/**
 * BriefReady — Always-On Interactive 3D Canvas Scene
 * Lightweight, zero-dependency 3D perspective engine rendered at retina DPI.
 * Features an architectural wireframe prism containing three floating requirement planes
 * (Confirmed / Unclear / Missing) plus live-count orbiting nodes. Drag to orbit in 3D!
 */
(function () {
  'use strict';

  const canvas = document.getElementById('hero-3d-canvas');
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext('2d');

  const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Live requirement counts synced via MutationObserver
  const counts = { confirmed: 1, unclear: 2, missing: 2 };

  function syncCountsFromDOM() {
    const c = parseInt((document.getElementById('count-confirmed') || {}).textContent || '0', 10) || 0;
    const u = parseInt((document.getElementById('count-unclear') || {}).textContent || '0', 10) || 0;
    const m = parseInt((document.getElementById('count-missing') || {}).textContent || '0', 10) || 0;
    if (c + u + m > 0) {
      counts.confirmed = c;
      counts.unclear = u;
      counts.missing = m;
    } else {
      counts.confirmed = 2;
      counts.unclear = 2;
      counts.missing = 2;
    }
  }

  ['count-confirmed', 'count-unclear', 'count-missing'].forEach(function (id) {
    const node = document.getElementById(id);
    if (node && window.MutationObserver) {
      new MutationObserver(syncCountsFromDOM).observe(node, { childList: true, characterData: true, subtree: true });
    }
  });
  syncCountsFromDOM();

  // Palette reads current Swiss theme dynamically
  function getPalette() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    return isDark
      ? {
          wire: 'rgba(107, 155, 255, 0.34)',
          wireStrong: 'rgba(140, 178, 255, 0.65)',
          label: '#b4bcc8',
          green: '#4ade80',
          greenFill: 'rgba(74, 222, 128, 0.14)',
          amber: '#fbbf24',
          amberFill: 'rgba(251, 191, 36, 0.14)',
          red: '#f87171',
          redFill: 'rgba(248, 113, 113, 0.14)'
        }
      : {
          wire: 'rgba(0, 47, 167, 0.18)',
          wireStrong: 'rgba(0, 47, 167, 0.44)',
          label: '#374151',
          green: '#15803d',
          greenFill: 'rgba(21, 128, 61, 0.10)',
          amber: '#b45309',
          amberFill: 'rgba(180, 83, 9, 0.10)',
          red: '#b91c1c',
          redFill: 'rgba(185, 28, 28, 0.10)'
        };
  }

  // Rotation & drag state
  let rotX = -0.34;
  let rotY = 0.52;
  let velX = 0;
  let velY = 0.0045;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let time = 0;
  let w = 0;
  let h = 0;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = Math.max(240, rect.width);
    h = Math.max(220, rect.height);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  // Pointer orbit controls
  canvas.addEventListener('pointerdown', function (e) {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = 'grabbing';
  });

  window.addEventListener('pointermove', function (e) {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    rotY += dx * 0.009;
    rotX = Math.max(-1.25, Math.min(1.25, rotX + dy * 0.009));
    velY = dx * 0.0016;
    velX = dy * 0.0012;
  });

  window.addEventListener('pointerup', function () {
    dragging = false;
    canvas.style.cursor = 'grab';
  });

  const resetBtn = document.getElementById('scene-reset-btn');
  if (resetBtn) {
    resetBtn.addEventListener('click', function () {
      rotX = -0.34;
      rotY = 0.52;
      velX = 0;
      velY = 0.0045;
    });
  }

  // 3D math helper
  function project(x, y, z) {
    const cosY = Math.cos(rotY);
    const sinY = Math.sin(rotY);
    const x1 = x * cosY - z * sinY;
    const z1 = x * sinY + z * cosY;

    const cosX = Math.cos(rotX);
    const sinX = Math.sin(rotX);
    const y2 = y * cosX - z1 * sinX;
    const z2 = y * sinX + z1 * cosX;

    const fov = Math.min(w, h) * 1.65;
    const dist = 4.2;
    const scale = fov / (dist + z2);
    return {
      x: w * 0.5 + x1 * scale,
      y: h * 0.5 + y2 * scale,
      z: z2,
      scale: scale
    };
  }

  // Outer architectural cube vertices & edges
  const S = 1.08;
  const cubeVerts = [
    [-S, -S, -S], [S, -S, -S], [S, S, -S], [-S, S, -S],
    [-S, -S, S], [S, -S, S], [S, S, S], [-S, S, S]
  ];
  const cubeEdges = [
    [0, 1], [1, 2], [2, 3], [3, 0],
    [4, 5], [5, 6], [6, 7], [7, 4],
    [0, 4], [1, 5], [2, 6], [3, 7]
  ];

  function drawPlane(yOffset, halfW, halfD, strokeColor, fillColor, label, countVal) {
    const bob = prefersReduced ? 0 : Math.sin(time * 1.6 + yOffset * 2.2) * 0.045;
    const y = yOffset + bob;
    const pts = [
      project(-halfW, y, -halfD),
      project(halfW, y, -halfD),
      project(halfW, y, halfD),
      project(-halfW, y, halfD)
    ];

    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fillStyle = fillColor;
    ctx.fill();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Label corner
    const labelPt = project(halfW * 0.92, y, halfD * 0.85);
    ctx.fillStyle = strokeColor;
    ctx.font = '600 10.5px Inter, Helvetica Neue, Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(label + ' (' + countVal + ')', labelPt.x, labelPt.y - 4);
  }

  function drawOrbitNodes(count, yOffset, radius, color, phaseOffset) {
    const clamped = Math.max(1, Math.min(8, count));
    for (let i = 0; i < clamped; i++) {
      const angle = (Math.PI * 2 * i) / clamped + time * 0.55 + phaseOffset;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const p = project(x, yOffset, z);
      const r = Math.max(2.6, Math.min(5.5, 4.1 - p.z * 0.7));
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }
  }

  function render() {
    ctx.clearRect(0, 0, w, h);
    const pal = getPalette();

    if (!dragging && !prefersReduced) {
      rotY += velY;
      rotX += velX;
      velX *= 0.94;
      velY = velY * 0.96 + 0.0045 * 0.04;
      time += 0.016;
    }

    // 1. Project & draw outer wireframe cube edges
    const pv = cubeVerts.map(function (v) { return project(v[0], v[1], v[2]); });
    cubeEdges.forEach(function (e) {
      const a = pv[e[0]];
      const b = pv[e[1]];
      const depthAvg = (a.z + b.z) * 0.5;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = depthAvg < 0 ? pal.wireStrong : pal.wire;
      ctx.lineWidth = depthAvg < 0 ? 1.25 : 0.9;
      ctx.stroke();
    });

    // Corner dots
    pv.forEach(function (p) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.1, 0, Math.PI * 2);
      ctx.fillStyle = pal.wireStrong;
      ctx.fill();
    });

    // 2. Depth-sort and draw 3 stacked requirement planes
    const planes = [
      { y: -0.52, hw: 0.78, hd: 0.58, stroke: pal.green, fill: pal.greenFill, label: 'CONFIRMED', count: counts.confirmed, phase: 0 },
      { y: 0.0, hw: 0.84, hd: 0.62, stroke: pal.amber, fill: pal.amberFill, label: 'UNCLEAR', count: counts.unclear, phase: 1.4 },
      { y: 0.52, hw: 0.78, hd: 0.58, stroke: pal.red, fill: pal.redFill, label: 'MISSING', count: counts.missing, phase: 2.8 }
    ];
    planes.sort(function (a, b) {
      return project(0, b.y, 0).z - project(0, a.y, 0).z;
    });

    planes.forEach(function (pl) {
      drawPlane(pl.y, pl.hw, pl.hd, pl.stroke, pl.fill, pl.label, pl.count);
      drawOrbitNodes(pl.count, pl.y, 0.96, pl.stroke, pl.phase);
    });

    window.requestAnimationFrame(render);
  }

  canvas.style.cursor = 'grab';
  render();
})();
