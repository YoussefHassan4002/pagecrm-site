(() => {
  const STEPS = [
    {
      rx: 14, ry: -18, rz: -1, tz: 0,
      label: 'STAGE 01 // LOCAL DOM SCAN (0 CREDITS)',
      panelStatus: 'LOCAL PREVIEW READY'
    },
    {
      rx: 8, ry: -26, rz: 1, tz: 18,
      label: 'STAGE 02 // GEMINI JSON BRIEF + ICP 9/10',
      panelStatus: 'BRIEF ENRICHED (1.4S)'
    },
    {
      rx: -7, ry: 22, rz: -1, tz: 12,
      label: 'STAGE 03 // DOMAIN DEDUPLICATION GATE',
      panelStatus: 'DEDUP MATCH -> PATCH'
    },
    {
      rx: 16, ry: 14, rz: 0, tz: 24,
      label: 'STAGE 04 // MULTI-CRM DISPATCH + DRAFT',
      panelStatus: 'SYNCED TO CRM (200 OK)'
    }
  ];

  const root = document.documentElement;
  const rig = document.getElementById('rig-3d');
  const scene = document.getElementById('scene-3d');
  const hudLabel = document.getElementById('hud-label');
  const hudAngle = document.getElementById('hud-angle');
  const panelLiveStatus = document.getElementById('panel-live-status');
  const chapters = Array.from(document.querySelectorAll('.chapter'));
  const hudButtons = Array.from(document.querySelectorAll('.hud-step-btn'));
  const motionToggle = document.getElementById('toggle-motion');
  const scrollBar = document.getElementById('scroll-bar');

  let activeStep = 0;
  let motionPaused = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let pointerOffsetX = 0;
  let pointerOffsetY = 0;
  let scrollMicroY = 0;
  let scrollMicroX = 0;
  const workflowSection = document.getElementById('workflow');

  function applyTransform() {
    if (!rig) return;
    const cfg = STEPS[activeStep] || STEPS[0];
    const rx = cfg.rx + pointerOffsetY + scrollMicroX;
    const ry = cfg.ry + pointerOffsetX + scrollMicroY;
    root.style.setProperty('--rx', `${rx.toFixed(1)}deg`);
    root.style.setProperty('--ry', `${ry.toFixed(1)}deg`);
    root.style.setProperty('--rz', `${cfg.rz}deg`);
    root.style.setProperty('--tz', `${cfg.tz}px`);
    if (hudAngle) {
      hudAngle.textContent = `ROT X: ${Math.round(rx)}° · Y: ${Math.round(ry)}° · Z: ${cfg.rz}°`;
    }
  }

  // Continuous pixel-smooth 3D micro-scrub on every scroll inside #workflow
  let rafScheduled = false;
  window.addEventListener('scroll', () => {
    if (motionPaused || !workflowSection || rafScheduled) return;
    rafScheduled = true;
    requestAnimationFrame(() => {
      rafScheduled = false;
      const rect = workflowSection.getBoundingClientRect();
      const total = Math.max(1, rect.height - window.innerHeight);
      const progress = Math.min(1, Math.max(0, -rect.top / total));
      scrollMicroY = Math.sin(progress * Math.PI * 3) * 6;
      scrollMicroX = Math.cos(progress * Math.PI * 2) * 4;
      applyTransform();
    });
  }, { passive: true });

  function setStep(idx) {
    if (idx < 0 || idx >= STEPS.length) return;
    activeStep = idx;
    if (rig) rig.dataset.step = String(idx);
    if (hudLabel) hudLabel.textContent = STEPS[idx].label;
    if (panelLiveStatus) panelLiveStatus.textContent = STEPS[idx].panelStatus;

    chapters.forEach((el, i) => el.classList.toggle('is-active', i === idx));
    hudButtons.forEach((btn, i) => btn.classList.toggle('is-active', i === idx));
    applyTransform();
  }

  // Scroll-triggered chapter transitions using IntersectionObserver (works cleanly on every browser!)
  if (chapters.length > 0) {
    const observer = new IntersectionObserver(
      (entries) => {
        let bestEntry = null;
        for (const entry of entries) {
          if (entry.isIntersecting && (!bestEntry || entry.intersectionRatio > bestEntry.intersectionRatio)) {
            bestEntry = entry;
          }
        }
        if (bestEntry) {
          const step = Number(bestEntry.target.dataset.step);
          if (!Number.isNaN(step) && step !== activeStep) {
            setStep(step);
          }
        }
      },
      { rootMargin: '-22% 0px -35% 0px', threshold: [0.25, 0.5, 0.75] }
    );
    chapters.forEach((ch) => observer.observe(ch));
  }

  // Click or keyboard select chapters / HUD step buttons
  chapters.forEach((ch) => {
    const activate = () => setStep(Number(ch.dataset.step));
    ch.addEventListener('click', activate);
    ch.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        activate();
      }
    });
  });

  hudButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.goto);
      setStep(idx);
      chapters[idx]?.scrollIntoView({ behavior: motionPaused ? 'auto' : 'smooth', block: 'center' });
    });
  });

  // Subtle interactive 3D pointer tilt on hover inside stage
  if (scene) {
    scene.addEventListener('pointermove', (e) => {
      if (motionPaused) return;
      const rect = scene.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      pointerOffsetX = nx * 14;
      pointerOffsetY = -ny * 10;
      applyTransform();
    });

    scene.addEventListener('pointerleave', () => {
      pointerOffsetX = 0;
      pointerOffsetY = 0;
      applyTransform();
    });
  }

  // Accessible Pause / Resume 3D Motion toggle (WCAG 2.2.2)
  function syncMotionState() {
    document.body.classList.toggle('motion-paused', motionPaused);
    if (motionToggle) {
      motionToggle.textContent = motionPaused ? 'Resume 3D Motion' : 'Pause 3D Motion';
    }
  }
  syncMotionState();
  motionToggle?.addEventListener('click', () => {
    motionPaused = !motionPaused;
    syncMotionState();
  });

  // Fallback scroll progress bar only if browser lacks native CSS scroll-driven animations
  if (scrollBar && !CSS.supports('(animation-timeline: scroll()) and (animation-range: 0% 100%)')) {
    const updateBar = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const pct = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      scrollBar.style.transform = `scaleX(${pct})`;
    };
    window.addEventListener('scroll', updateBar, { passive: true });
    updateBar();
  }

  // Pricing Monthly / Annual Switch
  const billingBtns = document.querySelectorAll('.billing-btn');
  const dynamicPrices = document.querySelectorAll('.plan-price[data-monthly]');
  billingBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.billing;
      billingBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
      dynamicPrices.forEach((el) => {
        const val = mode === 'annual' ? el.dataset.annual : el.dataset.monthly;
        const suffix = mode === 'annual' ? '/ mo (billed yearly)' : '/ mo';
        el.innerHTML = `$${val} <small>${suffix}</small>`;
      });
    });
  });

  // Accessible Free Key Form + Live ASP.NET Core 10 API integration
  const form = document.getElementById('free-key-form');
  const emailInput = document.getElementById('email');
  const keyOutput = document.getElementById('key-output');
  const keyText = document.getElementById('key-text');
  const copyBtn = document.getElementById('btn-copy-key');
  const submitBtn = document.getElementById('btn-mint-key');
  let lastIssuedKey = '';

  function syncEmailAria() {
    if (!emailInput) return;
    const invalid = !emailInput.validity.valid;
    emailInput.classList.toggle('user-invalid-fallback', invalid);
    emailInput.classList.toggle('user-valid-fallback', !invalid);
    emailInput.setAttribute('aria-invalid', invalid ? 'true' : 'false');
    const errId = emailInput.dataset.error;
    const base = 'email-hint';
    emailInput.setAttribute('aria-describedby', invalid && errId ? `${base} ${errId}` : base);
  }

  emailInput?.addEventListener('blur', syncEmailAria);
  emailInput?.addEventListener('input', () => {
    if (emailInput.getAttribute('aria-invalid') === 'true') syncEmailAria();
  });

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    syncEmailAria();
    if (!emailInput.checkValidity()) {
      emailInput.focus();
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Minting Key...';
    keyOutput.hidden = false;
    copyBtn.hidden = true;
    keyText.textContent = 'Contacting PageCRM API...';

    try {
      const res = await fetch('/api/license/free', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailInput.value.trim() })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Unable to issue key.');
      lastIssuedKey = data.licenseKey;
      keyText.textContent = `${data.licenseKey} (${data.remainingThisMonth}/${data.monthlyLimit} credits ready)`;
      copyBtn.hidden = false;
    } catch (err) {
      keyText.textContent = `Error: ${err.message}`;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Mint Free License Key';
    }
  });

  copyBtn?.addEventListener('click', async () => {
    if (!lastIssuedKey) return;
    await navigator.clipboard.writeText(lastIssuedKey);
    copyBtn.textContent = 'Copied!';
    setTimeout(() => { copyBtn.textContent = 'Copy Key'; }, 1500);
  });

  setStep(0);
})();
