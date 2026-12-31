/**
 * BriefReady — 3D Perspective, Scroll Parallax & Spline Embed Hook
 * Zero external dependencies, respects prefers-reduced-motion.
 */
(function () {
  'use strict';

  const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 1. Hero Interactive 3D Prism Tilt
  const visual = document.getElementById('hero-visual');
  const rig = document.getElementById('prism-rig');

  if (visual && rig && !prefersReduced) {
    visual.addEventListener('pointermove', function (e) {
      const rect = visual.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      const rotateY = nx * 22;
      const rotateX = -ny * 16;
      rig.style.transform = 'rotateX(' + rotateX.toFixed(2) + 'deg) rotateY(' + rotateY.toFixed(2) + 'deg)';
    });

    visual.addEventListener('pointerleave', function () {
      rig.style.transform = 'rotateX(0deg) rotateY(0deg)';
    });
  }

  // 2. Subtle 3D Tilt on Feature & Mockup Cards
  if (!prefersReduced) {
    document.querySelectorAll('.tilt-card').forEach(function (card) {
      card.addEventListener('pointermove', function (e) {
        const rect = card.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / rect.width - 0.5;
        const ny = (e.clientY - rect.top) / rect.height - 0.5;
        card.style.transform = 'perspective(700px) rotateX(' + (-ny * 6).toFixed(2) + 'deg) rotateY(' + (nx * 6).toFixed(2) + 'deg) translateY(-3px)';
      });
      card.addEventListener('pointerleave', function () {
        card.style.transform = '';
      });
    });
  }

  // 3. Scroll-Linked Aurora Orb Parallax
  if (!prefersReduced) {
    const orbs = document.querySelectorAll('.aurora-orb');
    let ticking = false;
    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(function () {
        const y = window.scrollY || 0;
        orbs.forEach(function (orb, idx) {
          const speed = (idx + 1) * 0.055;
          orb.style.marginTop = (y * speed).toFixed(1) + 'px';
        });
        ticking = false;
      });
    }, { passive: true });
  }

  // 4. Hero CTAs
  const launchBtn = document.getElementById('hero-launch-btn');
  const workspace = document.getElementById('workspace');
  if (launchBtn && workspace) {
    launchBtn.addEventListener('click', function () {
      workspace.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' });
      const ta = document.getElementById('request-textarea');
      if (ta) setTimeout(function () { ta.focus({ preventScroll: true }); }, 420);
    });
  }

  const heroExampleBtn = document.getElementById('hero-example-btn');
  if (heroExampleBtn) {
    heroExampleBtn.addEventListener('click', function () {
      const tryBtn = document.getElementById('btn-try-example');
      if (tryBtn) tryBtn.click();
      if (workspace) {
        workspace.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' });
      }
    });
  }

  // 5. Optional Spline 3D Scene Embed Modal
  const splineBtn = document.getElementById('hero-spline-btn');
  const splineModal = document.getElementById('spline-modal');
  const splineClose = document.getElementById('spline-modal-close');
  const splineApply = document.getElementById('spline-apply-btn');
  const splineReset = document.getElementById('spline-reset-btn');
  const splineInput = document.getElementById('spline-url-input');
  const splineSlot = document.getElementById('spline-embed-slot');

  function openModal() {
    if (splineModal) splineModal.classList.remove('hidden');
  }
  function closeModal() {
    if (splineModal) splineModal.classList.add('hidden');
  }

  function clearSplineSlot() {
    if (!splineSlot) return;
    while (splineSlot.firstChild) splineSlot.removeChild(splineSlot.firstChild);
    splineSlot.classList.add('hidden');
    if (rig) rig.classList.remove('hidden');
  }

  if (splineBtn) splineBtn.addEventListener('click', openModal);
  if (splineClose) splineClose.addEventListener('click', closeModal);
  if (splineModal) {
    splineModal.addEventListener('click', function (e) {
      if (e.target === splineModal) closeModal();
    });
  }

  if (splineApply && splineInput && splineSlot) {
    splineApply.addEventListener('click', function () {
      const raw = splineInput.value.trim();
      if (!raw) {
        clearSplineSlot();
        closeModal();
        return;
      }
      let parsed;
      try {
        parsed = new URL(raw);
      } catch (err) {
        return;
      }
      if (parsed.protocol !== 'https:') return;

      while (splineSlot.firstChild) splineSlot.removeChild(splineSlot.firstChild);
      const iframe = document.createElement('iframe');
      iframe.src = parsed.href;
      iframe.title = 'Custom Spline 3D Scene';
      iframe.loading = 'lazy';
      iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin');
      splineSlot.appendChild(iframe);
      splineSlot.classList.remove('hidden');
      if (rig) rig.classList.add('hidden');
      closeModal();
    });
  }

  if (splineReset) {
    splineReset.addEventListener('click', function () {
      if (splineInput) splineInput.value = '';
      clearSplineSlot();
      closeModal();
    });
  }
})();
