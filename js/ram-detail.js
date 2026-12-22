/* ==========================================================
   js/ram-detail.js
   Detailed "Inside RAM" zoom view matching inside-the-computer:
     - Pick any typed character (or type a custom char)
     - Live conversion: Char -> ASCII Decimal -> Hex -> 8-bit Binary
       with exact 128-64-32-16-8-4-2-1 place-value breakdown
     - Animated 8-bit DRAM cell array (Row Decoder + Word Line +
       8 Bit Lines + 8 Access Transistors + 8 Storage Capacitors)
     - 7-step write walkthrough (Prev / Play / Next / Speed)
     - Live "Refresh Row" & "Power Cut" buttons to prove DRAM
       capacitor leakage & volatility!
   ========================================================== */
(function (global) {
  'use strict';

  const BIT_WEIGHTS = [128, 64, 32, 16, 8, 4, 2, 1];

  const RAM_STEPS = [
    {
      badge: 'STEP 1/7',
      title: 'Receive Character from CPU',
      text: ch => `The CPU receives the character <b>"${esc(ch.disp)}"</b> from the keyboard and sends it to the RAM chip.`,
    },
    {
      badge: 'STEP 2/7',
      title: 'Convert to ASCII → 8-bit Binary',
      text: ch => `Computers only store <b>0s and 1s</b>! <b>"${esc(ch.disp)}"</b> becomes ASCII <b>${ch.code}</b> (<code>${ch.hex}</code>) = binary <code>${ch.bin}</code>.`,
    },
    {
      badge: 'STEP 3/7',
      title: 'Row Decoder Selects Word Line',
      text: (ch, addr) => `The <b>Row Decoder</b> takes address <code>${addr}</code> and raises its <b>Word Line</b> voltage HIGH (amber).`,
    },
    {
      badge: 'STEP 4/7',
      title: 'Transistor Switches Turn ON',
      text: () => `All 8 <b>Access Transistors</b> switch ON together, connecting the 8 <b>Bit Lines</b> down to the 8 tiny capacitors.`,
    },
    {
      badge: 'STEP 5/7',
      title: 'Bit Lines Charge Capacitors',
      text: ch => `Each bit travels down its wire: every <b>1</b> fills its capacitor with electric charge (glowing emerald); every <b>0</b> stays empty!`,
    },
    {
      badge: 'STEP 6/7',
      title: 'Word Line Closes — Byte Saved!',
      text: (ch, addr) => `The Word Line drops LOW, locking the transistors shut. <b>"${esc(ch.disp)}"</b> (<code>${ch.bin}</code>) is now saved at <code>${addr}</code>!`,
    },
    {
      badge: 'STEP 7/7',
      title: 'Auto-Refresh (Stops Leakage)',
      text: () => `Tiny capacitors slowly leak charge! Every ~<b>64 ms</b>, the <b>Sense Amps</b> read and refill every <code>1</code> capacitor so data isn’t lost.`,
    },
  ];

  function esc(s) {
    return String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  function charInfo(ch) {
    const c = (ch && ch.length > 0) ? ch[0] : 'H';
    const code = c.charCodeAt(0) & 0xFF;
    const hex = '0x' + code.toString(16).toUpperCase().padStart(2, '0');
    const bin = code.toString(2).padStart(8, '0');
    const bits = [...bin].map(Number);
    return { raw: c, disp: c === ' ' ? 'SPACE' : c, shortDisp: c === ' ' ? '␣' : c, code, hex, bin, bits };
  }

  function buildHTML(st) {
    const text = st.text || 'Hello!';
    const selIdx = Math.max(0, Math.min(text.length - 1, st.charIdx));
    const info = charInfo(text[selIdx]);
    const addr = '0x' + (0x1000 + selIdx).toString(16).toUpperCase();
    const step = st.step;
    const rs = RAM_STEPS[step];

    // Character selector pills from user's typed RAM text
    const charPills = [...text].slice(0, 16).map((ch, i) => {
      const disp = ch === ' ' ? '␣' : esc(ch);
      return `<button type="button" class="rd-ch-btn${i === selIdx ? ' on' : ''}" data-rd-ch="${i}" title="Inspect '${esc(ch)}' at 0x${(0x1000 + i).toString(16).toUpperCase()}">${disp}</button>`;
    }).join('');

    // Binary Place-Value Converter Cards
    const activeMath = step >= 1;
    const binCards = info.bits.map((b, i) => {
      const w = BIT_WEIGHTS[i];
      return `
        <div class="rd-bit-card${b ? ' is-one' : ' is-zero'}${activeMath ? ' show' : ''}">
          <span class="rd-w">${w}</span>
          <b class="rd-b">${b}</b>
          <span class="rd-m">${b ? '+' + w : '0'}</span>
        </div>
      `;
    }).join('');
    const sumTerms = info.bits.map((b, i) => b ? BIT_WEIGHTS[i] : null).filter(Boolean).join(' + ') || '0';

    // Detailed 8-Bit 1T1C DRAM Row SVG (Row Decoder + Word Line + 8 Bit Lines + Transistors + Capacitors + Sense Amps)
    const wordOn = step === 2 || step === 3 || step === 4;
    const txOn = step === 3 || step === 4;
    const driving = step === 4;
    const saved = step >= 5 && !st.powerCut;
    const leaking = step === 6 && !st.powerCut && !st.refreshed;
    const refreshed = st.refreshed && !st.powerCut;
    const capCharge = (bit) => {
      if (st.powerCut) return 0;
      if (bit === 0) return 0;
      if (step < 4) return 0;
      if (leaking) return 0.52;
      return 1;
    };

    const startX = 148;
    const gap = 102;
    let cellsSVG = '';
    info.bits.forEach((b, i) => {
      const cx = startX + i * gap;
      const charge = capCharge(b);
      const isOne = b === 1;
      const blColor = driving
        ? (isOne ? 'var(--accent)' : '#64748B')
        : (st.refreshed && isOne ? 'var(--signal)' : 'var(--i-wire)');
      const blActive = driving || (refreshed && isOne);

      // Capacitor fill height (max 42px)
      const chH = Math.round(42 * charge);
      const chY = 236 + (42 - chH);
      const chFill = charge === 0 ? 'transparent' : leaking ? '#F59E0B' : '#34D399';
      const lblCol = st.powerCut ? '#F87171' : charge > 0 ? '#34D399' : '#94A3B8';

      cellsSVG += `
        <g>
          <!-- Bit weight label at top -->
          <text x="${cx}" y="30" text-anchor="middle" class="mono" font-size="11" font-weight="800" fill="${isOne && step >= 1 ? 'var(--accent)' : 'var(--ink-3)'}">bit ${7 - i} (${BIT_WEIGHTS[i]})</text>
          <!-- Input bit pill at top of Bit Line -->
          <rect x="${cx - 19}" y="38" width="38" height="24" rx="7" fill="${step >= 1 ? (isOne ? 'var(--accent)' : 'var(--surface-2)') : 'var(--surface-2)'}" stroke="${step >= 1 && isOne ? 'var(--accent)' : 'var(--line)'}" stroke-width="1.6" />
          <text x="${cx}" y="54" text-anchor="middle" class="mono" font-size="14" font-weight="800" fill="${step >= 1 && isOne ? 'var(--accent-ink)' : 'var(--ink-2)'}">${step >= 1 ? b : '?'}</text>

          <!-- Vertical Bit Line -->
          <line x1="${cx}" y1="62" x2="${cx}" y2="306" stroke="${blColor}" stroke-width="${blActive ? 5 : 3}" stroke-linecap="round" />
          ${driving && isOne ? `<circle r="5" fill="#34D399"><animateMotion dur="0.7s" repeatCount="indefinite" path="M ${cx} 64 L ${cx} 224" /></circle>` : ''}
          ${refreshed && isOne ? `<circle r="5" fill="#F59E0B"><animateMotion dur="0.65s" repeatCount="indefinite" path="M ${cx} 302 L ${cx} 236" /></circle>` : ''}

          <!-- Access Transistor (Switch controlled by Word Line) -->
          <rect x="${cx - 34}" y="132" width="68" height="36" rx="8" fill="${txOn ? '#2A2108' : 'var(--i-chip)'}" stroke="${txOn ? 'var(--signal)' : 'var(--i-chip-edge)'}" stroke-width="${txOn ? 2.4 : 1.5}" />
          <text x="${cx}" y="148" text-anchor="middle" font-size="8.2" font-weight="800" fill="${txOn ? '#FDE68A' : '#CBD5E1'}">TRANSISTOR</text>
          <text x="${cx}" y="161" text-anchor="middle" class="mono" font-size="9.5" font-weight="800" fill="${txOn ? '#FBBF24' : '#64748B'}">${txOn ? 'ON (open)' : 'OFF'}</text>

          <!-- Connection from Transistor to Capacitor -->
          <line x1="${cx}" y1="168" x2="${cx}" y2="232" stroke="${txOn || charge > 0 ? '#34D399' : '#64748B'}" stroke-width="2.5" />

          <!-- Storage Capacitor (Battery/Bucket holding electric charge!) -->
          <rect x="${cx - 26}" y="232" width="52" height="50" rx="8" fill="#0F172A" stroke="${charge > 0 ? chFill : '#475569'}" stroke-width="2" />
          <rect x="${cx - 21}" y="${chY}" width="42" height="${chH}" rx="4" fill="${chFill}" opacity="${leaking ? 0.8 : 0.95}" style="transition:all .45s ease" />
          <text x="${cx}" y="262" text-anchor="middle" class="mono" font-size="14" font-weight="800" fill="${charge > 0 ? '#03140D' : '#94A3B8'}">${st.powerCut ? '0' : step < 4 ? '-' : b}</text>
          <text x="${cx}" y="296" text-anchor="middle" font-size="9.2" font-weight="800" fill="${lblCol}">${st.powerCut ? 'LOST!' : leaking && isOne ? 'Leaking!' : charge > 0 ? 'CHARGED (1)' : step >= 4 ? 'EMPTY (0)' : 'Capacitor'}</text>

          <!-- Sense Amplifier (Reads & Recharges!) -->
          <rect x="${cx - 32}" y="308" width="64" height="30" rx="7" fill="${refreshed && isOne ? 'var(--signal)' : 'var(--i-die-block)'}" stroke="${refreshed && isOne ? '#FDE68A' : 'var(--i-die-edge)'}" stroke-width="1.5" />
          <text x="${cx}" y="327" text-anchor="middle" font-size="9.5" font-weight="800" fill="${refreshed && isOne ? '#1E1400' : '#DCE4F2'}">Sense Amp</text>
        </g>
      `;
    });

    const diagSVG = `
      <svg class="rd-svg" viewBox="0 0 940 356" role="img" aria-label="Inside DRAM 8-bit 1T1C memory cells">
        <!-- Die Background -->
        <rect x="6" y="6" width="928" height="344" rx="16" fill="var(--i-die)" stroke="var(--i-die-edge)" stroke-width="1.8" />

        <!-- Word Line Wire running BEHIND all 8 transistors -->
        <line x1="94" y1="150" x2="896" y2="150" stroke="${wordOn ? 'var(--signal)' : '#475569'}" stroke-width="${wordOn ? 8 : 4}" stroke-linecap="round" style="transition:all .25s" />

        <!-- Row Decoder Box (Left) -->
        <rect x="20" y="96" width="84" height="108" rx="11" fill="${wordOn ? '#2A2108' : 'var(--i-die-block)'}" stroke="${wordOn ? 'var(--signal)' : 'var(--i-die-edge)'}" stroke-width="${wordOn ? 2.6 : 1.6}" />
        <text x="62" y="132" text-anchor="middle" font-size="10.5" font-weight="800" fill="${wordOn ? '#FDE68A' : '#E2E8F0'}">ROW</text>
        <text x="62" y="147" text-anchor="middle" font-size="10.5" font-weight="800" fill="${wordOn ? '#FDE68A' : '#E2E8F0'}">DECODER</text>
        <text x="62" y="170" text-anchor="middle" class="mono" font-size="10.5" font-weight="800" fill="${wordOn ? '#FBBF24' : '#34D399'}">${addr}</text>
        <text x="62" y="186" text-anchor="middle" font-size="8.5" font-weight="700" fill="#94A3B8">${wordOn ? 'ACTIVE!' : 'Idle'}</text>

        <!-- 8 Memory Cells (1 Transistor + 1 Capacitor each) -->
        ${cellsSVG}

        <!-- Word Line pill drawn ON TOP so vertical bit lines never cut through the text -->
        <g>
          <rect x="312" y="92" width="384" height="24" rx="12" fill="${wordOn ? '#2A2108' : '#0F172A'}" stroke="${wordOn ? 'var(--signal)' : '#475569'}" stroke-width="1.5" />
          <text x="504" y="108" text-anchor="middle" font-size="10.5" font-weight="800" fill="${wordOn ? '#FBBF24' : '#94A3B8'}">${wordOn ? '▲ WORD LINE HIGH — ALL 8 TRANSISTORS ON ▲' : `Word Line (${saved ? 'Closed — charges locked!' : 'Waiting for Row Decoder'})`}</text>
        </g>
      </svg>
    `;

    return `
      <div class="rd-wrap">
        <!-- Top Navigation Strip -->
        <div class="rd-topbar">
          <button type="button" class="btn" id="rd-back">← Back to PC Tower</button>
          <div class="rd-title-grp">
            <b>Inside RAM Chip — 1 Byte (8 Bits) Step-by-Step</b>
            <span>Click any letter you typed to see how it becomes 0s &amp; 1s inside tiny capacitors!</span>
          </div>
          <div class="rd-actions">
            <button type="button" class="btn rd-refresh-btn" id="rd-refresh" title="Recharge leaking capacitors">⚡ Refresh Row</button>
            <button type="button" class="btn rd-cut-btn${st.powerCut ? ' on' : ''}" id="rd-cut"><svg width="13" height="13" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" aria-hidden="true"><path d="M10 3v6"/><path d="M6.2 5.4a6.5 6.5 0 1 0 7.6 0"/></svg>${st.powerCut ? ' Restore Power' : ' Test Power Cut'}</button>
          </div>
        </div>

        <!-- Character Picker + Live Binary Conversion Strip -->
        <div class="rd-conv-bar">
          <div class="rd-picker">
            <span class="rd-lbl">Pick Letter:</span>
            <div class="rd-pills">${charPills}</div>
            <input type="text" id="rd-custom-char" maxlength="1" class="rd-custom" placeholder="+" title="Type any 1 character to test" aria-label="Test any single character">
          </div>

          <div class="rd-eq">
            <span class="rd-tok ch">'${esc(info.shortDisp)}'</span>
            <span class="rd-arr">→</span>
            <span class="rd-tok dec">ASCII ${info.code}</span>
            <span class="rd-arr">→</span>
            <span class="rd-tok hex">${info.hex}</span>
            <span class="rd-arr">→</span>
            <span class="rd-tok bin">${info.bin}</span>
          </div>
        </div>

        <!-- Place-Value Math Cards (128 + 64 + ... = ASCII) -->
        <div class="rd-math-row">
          <div class="rd-bits-strip">${binCards}</div>
          <div class="rd-sum-pill"><b>${sumTerms}</b> = <span class="mono">${info.code}</span> ('${esc(info.shortDisp)}')</div>
        </div>

        <!-- Main Interactive 8-Bit DRAM 1T1C Diagram -->
        <div class="rd-stage">${diagSVG}</div>

        <!-- Step Caption + Controls -->
        <div class="rd-foot">
          <div class="rd-cap">
            <span class="step-badge">${rs.badge}</span>
            <span class="rd-cap-txt">${st.powerCut ? '<b>POWER CUT!</b> Electricity stopped — every capacitor instantly drained to <b>0</b>! This is why RAM loses unsaved data.' : st.refreshed ? '<b>REFRESHED!</b> The Sense Amplifiers read every tiny voltage and recharged all <b>1</b> capacitors back to 100%!' : rs.text(info, addr)}</span>
          </div>
          <div class="rd-controls">
            <button type="button" class="btn icon" id="rd-prev" ${step <= 0 ? 'disabled' : ''} aria-label="Previous RAM step">‹</button>
            <button type="button" class="btn btn-p" id="rd-play">${st.playing ? '⏸ Pause' : '▶ Play Steps'}</button>
            <button type="button" class="btn icon" id="rd-next" ${step >= RAM_STEPS.length - 1 ? 'disabled' : ''} aria-label="Next RAM step">›</button>
            <button type="button" class="btn" id="rd-reset">↺ Restart</button>
          </div>
        </div>
      </div>
    `;
  }

  global.RamDetail = {
    RAM_STEPS,
    charInfo,
    buildHTML,
  };
})(window);
