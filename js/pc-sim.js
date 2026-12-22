/* ==========================================================
   js/pc-sim.js
   Interactive simulation matching ayan-1829/inside-the-computer:
     1. Power On walkthrough (8 steps: standby -> button -> PSU ->
        BIOS -> SSD -> RAM loads OS -> Monitor desktop ready)
     2. Live Keyboard -> CPU -> RAM byte-by-byte storage
     3. Save to SSD (RAM -> CPU -> SSD permanent storage)
     4. Power Off proves RAM wipes while SSD keeps the saved file!
   ========================================================== */
(function () {
  'use strict';

  const $ = id => document.getElementById(id);

  /* 8-step Power-On Walkthrough (matching inside-the-computer style) */
  const BOOT_STEPS = [
    {
      badge: 'STANDBY',
      title: 'Standby Power',
      text: 'The wall socket gives the PSU tiny <b>Standby power (5V)</b>, waiting at the Power Button.',
      flows: ['ac', 'sb'],
      lit: [['box-psu', 'lit-pow'], ['pwr-btn-box', 'lit-pow']],
      mon: 'off',
      fan: false,
      psuTxt: 'Standby (5V)',
      cpuTxt: 'Off',
    },
    {
      badge: 'STEP 1/7',
      title: 'Power Button Pressed',
      text: 'You press the <b>Power Button</b>! A tiny yellow signal runs to the motherboard to wake up the PC.',
      flows: ['ac', 'sb', 'sw'],
      lit: [['pwr-btn-box', 'lit-sig']],
      mon: 'off',
      fan: false,
      psuTxt: 'Waking up...',
      cpuTxt: 'Off',
    },
    {
      badge: 'STEP 2/7',
      title: 'Main Power Turns On',
      text: 'The <b>PSU</b> sends full DC power (12V, 5V, 3.3V) to the Motherboard, CPU, RAM, SSD, and Fan!',
      flows: ['ac', 'main'],
      lit: [['box-psu', 'lit-pow'], ['box-cpu', 'lit-pow'], ['box-ram', 'lit-pow'], ['box-ssd', 'lit-pow']],
      mon: 'off',
      fan: true,
      psuTxt: 'ON (12V / 5V / 3.3V)',
      cpuTxt: 'Powered',
    },
    {
      badge: 'STEP 3/7',
      title: 'CPU Reads BIOS',
      text: 'The <b>CPU</b> wakes up and reads the <b>BIOS chip</b> to check if RAM, SSD, Keyboard &amp; Screen work (POST).',
      flows: ['ac', 'main', 'bios'],
      lit: [['box-bios', 'lit-sig'], ['box-cpu', 'lit-sig']],
      mon: 'bios',
      bootPct: 35,
      bootSub: 'Checking CPU & RAM...',
      fan: true,
      psuTxt: 'ON (12V / 5V / 3.3V)',
      cpuTxt: 'Running BIOS',
    },
    {
      badge: 'STEP 4/7',
      title: 'Find OS on SSD',
      text: 'BIOS finishes checking! It asks the <b>SSD (permanent storage)</b> where the Operating System is stored.',
      flows: ['ac', 'main', 'ssd'],
      lit: [['box-ssd', 'lit-dat'], ['box-cpu', 'lit-dat']],
      mon: 'bios',
      bootPct: 62,
      bootSub: 'Found OS on SSD!',
      fan: true,
      psuTxt: 'ON (12V / 5V / 3.3V)',
      cpuTxt: 'Finding OS',
    },
    {
      badge: 'STEP 5/7',
      title: 'Load OS into RAM',
      text: 'The Operating System copies from slow <b>SSD → fast RAM</b> so the CPU can run everything quickly!',
      flows: ['ac', 'main', 'ssd', 'ram'],
      lit: [['box-ssd', 'lit-dat'], ['box-ram', 'lit-dat']],
      mon: 'bios',
      bootPct: 86,
      bootSub: 'Loading OS into RAM...',
      fan: true,
      psuTxt: 'ON (12V / 5V / 3.3V)',
      cpuTxt: 'Loading RAM',
    },
    {
      badge: 'STEP 6/7',
      title: 'Desktop Sent to Monitor',
      text: 'The CPU sends the screen image to the <b>Monitor</b>. Almost ready!',
      flows: ['ac', 'main', 'mon'],
      lit: [['box-cpu', 'lit-dat']],
      mon: 'bios',
      bootPct: 100,
      bootSub: 'Starting desktop...',
      fan: true,
      psuTxt: 'ON (12V / 5V / 3.3V)',
      cpuTxt: 'Drawing Screen',
    },
    {
      badge: 'PC READY ✓',
      title: 'Computer is ON!',
      text: 'Ready! <b>Type any text</b> in the right box to watch each letter save in <b>RAM</b>, then click <b>Save to SSD</b>!',
      flows: ['ac', 'main'],
      lit: [],
      mon: 'on',
      fan: true,
      psuTxt: 'ON (12V / 5V / 3.3V)',
      cpuTxt: 'Ready',
    },
  ];

  const PART_INFO = {
    'power-button': { name: 'Power Button', text: 'Sends a tiny momentary signal (PWR_SW#) to the motherboard telling the PSU to turn on full power.' },
    psu: { name: 'PSU (Power Supply)', text: 'Converts wall AC electricity into safe DC power (+12V, +5V, +3.3V) for every part inside the PC.' },
    motherboard: { name: 'Motherboard', text: 'The green main circuit board whose copper wires connect the CPU, RAM, SSD, Keyboard, and Monitor.' },
    bios: { name: 'BIOS Chip', text: 'Holds permanent startup instructions. Every time you press Power, the CPU reads BIOS first to check hardware.' },
    cpu: { name: 'CPU (Brain)', text: 'Processes every keystroke, runs programs, moves typed text into RAM, and copies files to the SSD when you Save.' },
    ram: { name: 'RAM (Temporary Memory)', text: 'Ultra-fast workspace holding the OS and what you are typing right now. Everything inside RAM is LOST when power turns off!' },
    ssd: { name: 'SSD (Permanent Storage)', text: 'Keeps the Operating System and your saved files safe even after you unplug or turn OFF the computer.' },
    keyboard: { name: 'Keyboard', text: 'Turns every key you press into a digital code (ASCII/USB) and sends it straight to the CPU.' },
    monitor: { name: 'Monitor', text: 'Shows the desktop, BIOS startup progress, and the live text currently held inside RAM.' },
    cooling: { name: 'Cooling Fan', text: 'Spins as soon as main power turns on to blow cool air and stop the CPU from overheating.' },
  };

  /* App State */
  const state = {
    step: 0,              // 0 = standby, 1..7 = booting/ready
    playing: false,
    timer: null,
    speedMs: 1100,
    ramText: '',          // live typed text in volatile RAM
    savedFiles: [],       // [{ name, text, bytes }] persisted in SSD!
    savedSnapshot: '',    // last saved text to track UNSAVED badge
    activePart: null,     // clicked SVG part key
  };

  const isOn = () => state.step === BOOT_STEPS.length - 1;

  function clearFx() {
    $('fx-layer').innerHTML = '';
  }

  /* Fire a glowing travelling dot along an SVG path */
  function fireDot(pathD, color, label, durMs = 620) {
    const ns = 'http://www.w3.org/2000/svg';
    const g = document.createElementNS(ns, 'g');
    const id = 'd_' + Math.random().toString(36).slice(2, 8);

    const p = document.createElementNS(ns, 'path');
    p.setAttribute('id', id);
    p.setAttribute('d', pathD);
    p.setAttribute('fill', 'none');
    p.setAttribute('stroke', color);
    p.setAttribute('stroke-width', '4');
    p.setAttribute('opacity', '0.55');

    const c = document.createElementNS(ns, 'circle');
    c.setAttribute('r', '7');
    c.setAttribute('fill', color);
    c.setAttribute('stroke', '#ffffff');
    c.setAttribute('stroke-width', '2');
    c.style.filter = `drop-shadow(0 0 6px ${color})`;

    const am = document.createElementNS(ns, 'animateMotion');
    am.setAttribute('dur', `${(durMs / 1000).toFixed(2)}s`);
    am.setAttribute('fill', 'freeze');
    const mp = document.createElementNS(ns, 'mpath');
    mp.setAttribute('href', `#${id}`);
    am.appendChild(mp);
    c.appendChild(am);

    g.appendChild(p);
    g.appendChild(c);

    if (label) {
      const t = document.createElementNS(ns, 'text');
      t.setAttribute('font-family', 'JetBrains Mono, monospace');
      t.setAttribute('font-size', '11');
      t.setAttribute('font-weight', '800');
      t.setAttribute('fill', '#FFFFFF');
      t.setAttribute('stroke', '#0F1A24');
      t.setAttribute('stroke-width', '3.5');
      t.setAttribute('paint-order', 'stroke');
      t.setAttribute('text-anchor', 'middle');
      t.setAttribute('dy', '-12');
      t.textContent = label;
      const am2 = am.cloneNode(true);
      t.appendChild(am2);
      g.appendChild(t);
    }

    $('fx-layer').appendChild(g);
    setTimeout(() => g.remove(), durMs + 140);
  }

  /* Update SVG visuals for current boot step */
  function renderScene() {
    const s = BOOT_STEPS[state.step];

    // Caption bar
    $('step-badge').textContent = s.badge;
    $('cap-text').innerHTML = s.text;
    const pill = $('pwr-pill');
    if (state.step === 0) { pill.textContent = 'STANDBY'; pill.className = 'pwr-pill off'; }
    else if (isOn()) { pill.textContent = 'PC ON'; pill.className = 'pwr-pill on'; }
    else { pill.textContent = 'BOOTING...'; pill.className = 'pwr-pill boot'; }

    const pwrIcon = '<svg width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M10 3v6"/><path d="M6.2 5.4a6.5 6.5 0 1 0 7.6 0"/></svg>';
    // Power Button state & SVG visual
    const pwrBtn = $('btn-power');
    const svgPwr = $('svg-pwr-btn');
    if (isOn()) {
      pwrBtn.innerHTML = `${pwrIcon} Power Off`;
      pwrBtn.className = 'btn btn-off';
      svgPwr.classList.remove('pwr-pulse');
      svgPwr.classList.add('pwr-on');
      $('pwr-hint-lbl').textContent = 'ON';
    } else if (state.step === 0) {
      pwrBtn.innerHTML = `${pwrIcon} Power On`;
      pwrBtn.className = 'btn btn-p';
      svgPwr.classList.add('pwr-pulse');
      svgPwr.classList.remove('pwr-on');
      $('pwr-hint-lbl').textContent = 'Click!';
    } else {
      pwrBtn.innerHTML = `${pwrIcon} Power Off`;
      pwrBtn.className = 'btn btn-off';
      svgPwr.classList.remove('pwr-pulse');
      svgPwr.classList.add('pwr-on');
      $('pwr-hint-lbl').textContent = 'Boot...';
    }

    // Flows on wires
    document.querySelectorAll('.flow-glow').forEach(el => el.classList.remove('active'));
    s.flows.forEach(name => {
      document.querySelectorAll(`.flow-${name}`).forEach(el => el.classList.add('active'));
    });

    // Component highlights
    ['box-psu', 'pwr-btn-box', 'box-bios', 'box-cpu', 'box-ram', 'box-ssd'].forEach(id => {
      $(id).classList.remove('lit-pow', 'lit-sig', 'lit-dat');
    });
    s.lit.forEach(([id, cls]) => $(id).classList.add(cls));

    // Fan spin
    $('fan-blades').classList.toggle('fan-spin', !!s.fan);
    $('psu-state-txt').textContent = s.psuTxt;
    $('cpu-state-txt').textContent = s.cpuTxt;

    // Monitor screen states
    const scr = $('mon-screen');
    $('mon-off-g').setAttribute('opacity', s.mon === 'off' ? '1' : '0');
    $('mon-bios-g').setAttribute('opacity', s.mon === 'bios' ? '1' : '0');
    $('mon-on-g').setAttribute('opacity', s.mon === 'on' ? '1' : '0');
    scr.setAttribute('class', s.mon === 'on' ? 'mon-screen-on' : s.mon === 'bios' ? 'mon-screen-bios' : 'mon-screen-off');
    $('mon-led').setAttribute('fill', s.mon === 'off' ? '#475569' : '#34D399');
    if (s.mon === 'bios') {
      $('mon-boot-sub').textContent = s.bootSub || '';
      $('mon-boot-bar').setAttribute('width', String(Math.round(1.6 * (s.bootPct || 20))));
    }

    // SSD status text
    const nFiles = state.savedFiles.length;
    $('ssd-svg-txt').textContent = `OS ready • ${nFiles} file${nFiles === 1 ? '' : 's'} saved`;
    $('ssd-led').setAttribute('fill', state.step >= 2 ? '#34D399' : '#475569');

    // Playback buttons
    $('btn-prev').disabled = state.step <= 0;
    $('btn-next').disabled = state.step >= BOOT_STEPS.length - 1;
    $('btn-play').textContent = state.playing ? '⏸' : '▶';

    // Enable/disable live typing test
    const ready = isOn();
    $('type-input').disabled = !ready;
    $('file-name').disabled = !ready;
    $('btn-save').disabled = !ready || state.ramText.length === 0;
    $('tc-lock').textContent = ready ? 'PC ON — Type Now!' : 'Turn PC ON first!';
    $('tc-lock').classList.toggle('ready', ready);

    renderMemoryViews();
    renderInfoCard();
  }

  /* Update Monitor Notepad, RAM Bytes Grid, RAM SVG cells, and SSD Files */
  function renderMemoryViews() {
    const ready = isOn();
    const txt = state.ramText;

    // Monitor Notepad text
    const np = $('mon-notepad');
    if (!txt) {
      np.innerHTML = `<span class="mon-placeholder">Type in the box on the right →</span><span class="mon-cursor"></span>`;
    } else {
      np.innerHTML = `${esc(txt)}<span class="mon-cursor"></span>`;
    }
    const unsaved = txt.length > 0 && txt !== state.savedSnapshot;
    const tag = $('mon-unsaved-tag');
    if (txt.length === 0) { tag.textContent = 'EMPTY'; tag.style.fill = '#64748B'; }
    else if (unsaved) { tag.textContent = 'UNSAVED (RAM)'; tag.style.fill = '#B45309'; }
    else { tag.textContent = 'SAVED ✓'; tag.style.fill = '#047857'; }
    $('mon-win-title').textContent = `📝 ${$('file-name').value || 'notes.txt'} (in RAM)`;
    $('mon-task-txt').textContent = ready
      ? `RAM: ${txt.length} bytes  •  SSD: ${state.savedFiles.length} saved`
      : 'Off';

    // SVG RAM 6 visual cells
    const cells = $('ram-svg-cells').querySelectorAll('rect');
    cells.forEach((rect, i) => {
      const ch = ready ? txt[i] : null;
      rect.classList.toggle('filled', ch !== undefined && ch !== null);
    });

    // Right panel RAM Byte Grid
    const grid = $('ram-grid');
    if (!ready) {
      grid.innerHTML = `<div class="mem-empty">Power off — RAM is completely empty!</div>`;
    } else if (txt.length === 0) {
      grid.innerHTML = `<div class="mem-empty">RAM is waiting for you to type...</div>`;
    } else {
      grid.innerHTML = [...txt].map((ch, i) => {
        const code = ch.charCodeAt(0);
        const hex = '0x' + code.toString(16).toUpperCase().padStart(2, '0');
        const disp = ch === ' ' ? '␣' : esc(ch);
        return `<div class="b-cell" title="Address 0x${(0x1000 + i).toString(16).toUpperCase()} · ASCII ${code}"><b>${disp}</b><span>${hex}</span></div>`;
      }).join('');
    }

    // SSD Permanent Files
    const ssdEl = $('ssd-files');
    if (state.savedFiles.length === 0) {
      ssdEl.innerHTML = `<div class="mem-empty">No file saved yet. Type text &amp; click Save!</div>`;
    } else {
      ssdEl.innerHTML = state.savedFiles.map((f, i) => `
        <div class="ssd-file">
          <b>📄 ${esc(f.name)}</b>
          <span title="${esc(f.text)}">${esc(f.text)}</span>
          <button type="button" class="open-btn" data-open="${i}" ${ready ? '' : 'disabled'}>Open</button>
        </div>
      `).join('');
      ssdEl.querySelectorAll('[data-open]').forEach(btn => {
        btn.addEventListener('click', () => loadFromSSD(parseInt(btn.dataset.open, 10)));
      });
    }
  }

  /* Info Card: either clicked part explanation OR clickable boot step list */
  function renderInfoCard() {
    const el = $('info-card');
    if (state.activePart && PART_INFO[state.activePart]) {
      const p = PART_INFO[state.activePart];
      el.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
          <h3 style="margin:0">${esc(p.name)}</h3>
          <button type="button" class="open-btn" id="btn-show-steps">Show Boot Steps</button>
        </div>
        <p>${esc(p.text)}</p>
      `;
      $('btn-show-steps').addEventListener('click', () => {
        state.activePart = null;
        document.querySelectorAll('.part').forEach(x => x.classList.remove('sel'));
        renderInfoCard();
      });
      return;
    }

    const items = BOOT_STEPS.map((s, i) => {
      const cls = i === state.step ? 'cur' : i < state.step ? 'done' : '';
      return `<li class="${cls}" data-step="${i}"><span class="sn">${i < state.step ? '✓' : i}</span><span>${esc(s.title)}</span></li>`;
    }).join('');
    el.innerHTML = `<h3>Power-On Walkthrough (click any step)</h3><ul class="step-list">${items}</ul>`;
    el.querySelectorAll('[data-step]').forEach(li => {
      li.addEventListener('click', () => {
        stopBoot();
        const target = parseInt(li.dataset.step, 10);
        if (target === 0) powerOff();
        else { state.step = target; renderScene(); }
      });
    });
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  /* ---------- Boot Playback ---------- */
  function stopBoot() {
    state.playing = false;
    if (state.timer) { clearTimeout(state.timer); state.timer = null; }
    $('btn-play').textContent = '▶';
  }

  function playBoot() {
    if (state.step >= BOOT_STEPS.length - 1) return;
    state.playing = true;
    $('btn-play').textContent = '⏸';
    const advance = () => {
      if (!state.playing) return;
      if (state.step < BOOT_STEPS.length - 1) {
        state.step++;
        renderScene();
        if (state.step < BOOT_STEPS.length - 1) {
          state.timer = setTimeout(advance, state.speedMs);
        } else {
          stopBoot();
          $('type-input').focus();
        }
      } else {
        stopBoot();
      }
    };
    state.timer = setTimeout(advance, Math.min(500, state.speedMs));
  }

  function powerOff() {
    stopBoot();
    state.step = 0;
    // PROVE RAM IS VOLATILE: wiping RAM on Power Off!
    state.ramText = '';
    state.savedSnapshot = '';
    $('type-input').value = '';
    clearFx();
    renderScene();
    $('cap-text').innerHTML = state.savedFiles.length > 0
      ? `<b>Power OFF!</b> Notice RAM was <b>WIPED empty</b> — but your file is still safe in <b>SSD</b>! Press Power On to load it back.`
      : `<b>Power OFF!</b> Notice <b>RAM</b> cleared immediately. Press <b>Power On</b> to start again!`;
  }

  /* ---------- Live Actions: Type -> RAM, Save -> SSD, Load -> RAM ---------- */
  function handleTyping(val) {
    if (!isOn()) return;
    const prevLen = state.ramText.length;
    state.ramText = val;
    const newChar = val.length > prevLen ? val[val.length - 1] : null;

    if (newChar) {
      // Flash keyboard keys
      $('kb-keys').classList.add('kb-flash');
      setTimeout(() => $('kb-keys').classList.remove('kb-flash'), 160);

      // Fire animated keystroke dot: Keyboard -> CPU edge -> RAM (stays clean behind CPU text!)
      const disp = newChar === ' ' ? 'SPACE' : newChar;
      fireDot('M 278 446 H 460 V 310 H 542 V 206 H 634 V 196 H 750', '#E39A12', disp, 580);
      // And send updated display signal: CPU -> Monitor
      setTimeout(() => fireDot('M 640 176 H 442 V 228 H 378', '#047857', '', 380), 220);

      $('cap-text').innerHTML = `Key <b>"${esc(disp)}"</b> → Keyboard → CPU → stored in <b>RAM</b> as <code>0x${newChar.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}</code> (Temporary!)`;
    } else {
      $('cap-text').innerHTML = `Updated text in <b>RAM</b> (${val.length} bytes). Click <b>Save to SSD</b> to keep it permanently!`;
    }

    $('btn-save').disabled = state.ramText.length === 0;
    renderMemoryViews();
  }

  function saveToSSD() {
    if (!isOn() || !state.ramText) return;
    const name = ($('file-name').value || 'notes.txt').trim();
    const existing = state.savedFiles.findIndex(f => f.name === name);
    const entry = { name, text: state.ramText, bytes: state.ramText.length };
    if (existing >= 0) state.savedFiles[existing] = entry;
    else state.savedFiles.unshift(entry);
    state.savedSnapshot = state.ramText;

    // Animated Data Save: RAM -> CPU -> SSD (Emerald permanent glow!)
    fireDot('M 750 196 H 678 V 298', '#047857', `SAVE ${name}`, 780);
    $('box-ram').classList.add('lit-dat');
    $('box-ssd').classList.add('lit-dat');
    setTimeout(() => {
      $('box-ram').classList.remove('lit-dat');
      $('box-ssd').classList.remove('lit-dat');
    }, 900);

    $('cap-text').innerHTML = `💾 Saved <b>${esc(name)}</b> from <b>RAM → CPU → SSD</b>! Now try clicking <b>Power Off</b> — your file will stay safe!`;
    renderScene();
  }

  function loadFromSSD(idx) {
    if (!isOn() || !state.savedFiles[idx]) return;
    const f = state.savedFiles[idx];
    $('file-name').value = f.name;
    $('type-input').value = f.text;
    state.ramText = f.text;
    state.savedSnapshot = f.text;

    // Animated Data Load: SSD -> CPU -> RAM -> Monitor!
    fireDot('M 678 298 V 196 H 750', '#047857', `LOAD ${f.name}`, 720);
    setTimeout(() => fireDot('M 640 176 H 442 V 228 H 378', '#047857', '', 420), 260);
    $('cap-text').innerHTML = `Opened <b>${esc(f.name)}</b> from <b>SSD → RAM → Monitor</b>! All ${f.bytes} bytes restored.`;
    renderScene();
  }

  /* ---------- Events ---------- */
  $('btn-power').addEventListener('click', () => {
    if (state.step === 0) playBoot();
    else powerOff();
  });

  $('svg-pwr-btn').addEventListener('click', e => {
    e.stopPropagation();
    if (state.step === 0) playBoot();
    else powerOff();
  });

  $('btn-play').addEventListener('click', () => {
    if (state.playing) stopBoot();
    else if (state.step < BOOT_STEPS.length - 1) playBoot();
  });

  $('btn-next').addEventListener('click', () => {
    stopBoot();
    if (state.step < BOOT_STEPS.length - 1) { state.step++; renderScene(); }
  });

  $('btn-prev').addEventListener('click', () => {
    stopBoot();
    if (state.step > 0) { state.step--; renderScene(); }
  });

  $('btn-reset').addEventListener('click', () => {
    stopBoot();
    state.savedFiles = [];
    powerOff();
  });

  document.querySelectorAll('.spd-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.spd-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.speedMs = parseInt(btn.dataset.ms, 10);
    });
  });

  $('type-input').addEventListener('input', e => handleTyping(e.target.value));
  $('file-name').addEventListener('input', renderMemoryViews);
  $('btn-save').addEventListener('click', saveToSSD);

  // Click any part on the SVG to read its simple explanation (clicking RAM opens Inside-RAM zoom!)
  document.querySelectorAll('.part[data-part]').forEach(el => {
    el.addEventListener('click', () => {
      const k = el.dataset.part;
      if (k === 'power-button') return; // handled above
      if (k === 'ram') { openRamDetail(); return; }
      document.querySelectorAll('.part').forEach(x => x.classList.remove('sel'));
      el.classList.add('sel');
      state.activePart = k;
      renderInfoCard();
    });
  });

  /* ---------- Detailed Inside-RAM Zoom View ---------- */
  const rdState = {
    open: false,
    step: 0,
    charIdx: 0,
    customChar: null,
    playing: false,
    timer: null,
    powerCut: false,
    refreshed: false,
  };

  function getRdText() {
    if (rdState.customChar) return rdState.customChar;
    if (state.ramText && state.ramText.length > 0) return state.ramText;
    if (state.savedFiles.length > 0) return state.savedFiles[0].text;
    return 'Hello!';
  }

  function stopRdPlay() {
    rdState.playing = false;
    if (rdState.timer) { clearTimeout(rdState.timer); rdState.timer = null; }
  }

  function renderRamDetail() {
    const view = $('ram-detail-view');
    if (!rdState.open) { view.hidden = true; return; }
    view.hidden = false;
    const text = getRdText();
    if (rdState.charIdx >= text.length) rdState.charIdx = 0;

    view.innerHTML = window.RamDetail.buildHTML({
      text,
      charIdx: rdState.charIdx,
      step: rdState.step,
      playing: rdState.playing,
      powerCut: rdState.powerCut,
      refreshed: rdState.refreshed,
    });

    $('rd-back').addEventListener('click', closeRamDetail);
    $('rd-prev').addEventListener('click', () => { stopRdPlay(); rdState.refreshed = false; rdState.powerCut = false; rdState.step = Math.max(0, rdState.step - 1); renderRamDetail(); });
    $('rd-next').addEventListener('click', () => { stopRdPlay(); rdState.refreshed = false; rdState.powerCut = false; rdState.step = Math.min(window.RamDetail.RAM_STEPS.length - 1, rdState.step + 1); renderRamDetail(); });
    $('rd-reset').addEventListener('click', () => { stopRdPlay(); rdState.refreshed = false; rdState.powerCut = false; rdState.step = 0; renderRamDetail(); });
    $('rd-play').addEventListener('click', () => {
      if (rdState.playing) { stopRdPlay(); renderRamDetail(); return; }
      rdState.powerCut = false;
      rdState.refreshed = false;
      if (rdState.step >= window.RamDetail.RAM_STEPS.length - 1) rdState.step = 0;
      rdState.playing = true;
      renderRamDetail();
      const tick = () => {
        if (!rdState.playing) return;
        rdState.timer = setTimeout(() => {
          if (!rdState.playing) return;
          if (rdState.step < window.RamDetail.RAM_STEPS.length - 1) {
            rdState.step++;
            renderRamDetail();
            tick();
          } else {
            stopRdPlay();
            renderRamDetail();
          }
        }, 1250);
      };
      tick();
    });

    $('rd-refresh').addEventListener('click', () => {
      stopRdPlay();
      rdState.powerCut = false;
      rdState.step = 6;
      rdState.refreshed = true;
      renderRamDetail();
      setTimeout(() => {
        if (rdState.open && rdState.refreshed) { rdState.refreshed = false; renderRamDetail(); }
      }, 2100);
    });

    $('rd-cut').addEventListener('click', () => {
      stopRdPlay();
      rdState.refreshed = false;
      rdState.powerCut = !rdState.powerCut;
      if (!rdState.powerCut) rdState.step = 5;
      renderRamDetail();
    });

    view.querySelectorAll('[data-rd-ch]').forEach(btn => {
      btn.addEventListener('click', () => {
        stopRdPlay();
        rdState.customChar = null;
        rdState.charIdx = parseInt(btn.dataset.rdCh, 10);
        rdState.powerCut = false;
        rdState.refreshed = false;
        rdState.step = 1; // jump to conversion step immediately so change is obvious!
        renderRamDetail();
      });
    });

    $('rd-custom-char').addEventListener('input', e => {
      const v = e.target.value;
      if (v && v.length > 0) {
        stopRdPlay();
        rdState.customChar = v[v.length - 1];
        rdState.charIdx = 0;
        rdState.powerCut = false;
        rdState.refreshed = false;
        rdState.step = 1;
        renderRamDetail();
      }
    });
  }

  function openRamDetail() {
    stopBoot();
    rdState.open = true;
    rdState.powerCut = false;
    rdState.refreshed = false;
    rdState.customChar = null;
    rdState.charIdx = state.ramText.length > 0 ? Math.max(0, state.ramText.length - 1) : 0;
    rdState.step = 0;
    renderRamDetail();
  }

  function closeRamDetail() {
    stopRdPlay();
    rdState.open = false;
    renderRamDetail();
  }

  $('btn-zoom-ram').addEventListener('click', openRamDetail);

  // Theme toggle
  const syncTheme = () => {
    const dark = document.documentElement.dataset.theme === 'dark';
    $('btn-theme').textContent = dark ? '☀️' : '🌙';
    $('btn-theme').title = dark ? 'Light mode' : 'Dark mode';
  };
  syncTheme();
  $('btn-theme').addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('itc-mini-theme', next); } catch (e) {}
    syncTheme();
  });

  // Initial render
  renderScene();
})();
