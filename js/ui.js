(function (global) {
  'use strict';

  const D = global.EP_DATA;
  const E = global.EP_ENGINE;

  let currentPage = 'home';
  let groupOpenState = {
    cultivation: true,
    physical: false,
    gathering: true,
    research: false,
    special: true,
    places_open: true,
    places_special: true,
    facilities: false
  };
  let resourceGroupOpen = {
    Vitality: true,
    Mental: true,
    Energy: true,
    'Elemental energy': true,
    Materials: true
  };
  let selectedSlotEdit = 0;

  const toastEl = document.getElementById('toast');
  let toastTimer = null;

  function toast(msg) {
    if (!msg) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  function esc(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function switchPage(id) {
    currentPage = id;
    document.querySelectorAll('.page').forEach((p) => p.classList.toggle('active', p.id === id));
    document.querySelectorAll('#nav button').forEach((b) => b.classList.toggle('active', b.dataset.page === id));
    renderActiveSystemPage();
  }

  function openModal(kicker, title, htmlBody) {
    document.getElementById('modalKicker').textContent = kicker;
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalBody').innerHTML = htmlBody;
    document.getElementById('backdrop').classList.add('open');
  }

  function closeModal() {
    document.getElementById('backdrop').classList.remove('open');
  }

  function openDetailModal(key) {
    const s = E.state;
    if (D.RESOURCE_META[key]) {
      const m = D.RESOURCE_META[key];
      const r = s.resources[key];
      openModal(
        'RESOURCE DETAILS',
        m.name,
        `<div class="detail"><div><b>${m.name}</b><strong>${Math.floor(r.cur)} / ${Math.floor(r.max)}</strong></div><p>${m.desc}</p></div>`
      );
      return;
    }
    if (D.MATERIAL_META[key]) {
      const m = D.MATERIAL_META[key];
      const qty = s.materials[key] || 0;
      const usable = ['wild_herbs', 'pure_water', 'healing_talisman'].includes(key);
      openModal(
        'MATERIAL DETAILS',
        m.name,
        `<div class="detail"><div><b>${m.name}</b><strong>${qty}</strong></div><p>${m.desc}</p></div>` +
          (usable
            ? `<div class="btn-row" style="margin-top:8px"><button class="btn-sm btn-gold" data-use-mat="${key}">Use 1 ${m.name}</button></div>`
            : '')
      );
    }
  }

  function openRoutinePicker(slotIdx) {
    selectedSlotEdit = slotIdx;
    const s = E.state;
    const currentId = s.focusSlots[slotIdx];
    const cards = Object.values(D.ROUTINES)
      .map((r) => {
        const isHere = r.id === currentId;
        const otherIdx = s.focusSlots.indexOf(r.id);
        return `
          <div class="detail">
            <div><b>${r.name}</b><span class="tag ${isHere ? 'tag-gold' : ''}">${r.tag}</span></div>
            <p>${r.desc}</p>
            <div class="btn-row" style="margin-top:5px">
              <button class="btn-sm ${isHere ? 'btn-gold' : ''}" data-pick-routine="${r.id}">
                ${isHere ? 'Active in Slot ' + (slotIdx + 1) : otherIdx !== -1 ? 'Swap from Slot ' + (otherIdx + 1) : 'Assign to Slot ' + (slotIdx + 1)}
              </button>
            </div>
          </div>`;
      })
      .join('');
    openModal('DANTIAN FOCUS', `Assign Focus Slot ${slotIdx + 1}`, cards);
  }

  // --- Fast Tick Renderers (no full DOM wipe) ---
  function renderTopBar() {
    const s = E.state;
    const world = D.WORLDS[s.worldId];
    const loc = D.LOCATIONS[s.location];
    const realm = D.REALMS[s.realmIndex];
    document.getElementById('topTierLabel').textContent = `TIER ${world.tier} · ${world.name.toUpperCase()}`;
    document.getElementById('topLocation').textContent = `⌖ ${loc.name}`;
    document.getElementById('topStats').innerHTML = `${realm.name}　 Age <b>${Math.floor(s.ageYears)}</b>　 Lifespan <b>${Math.floor(s.maxLifespan)}y</b>`;
    document.getElementById('topTime').textContent = `◷ ${E.formatClock()}`;
  }

  function renderOngoingBar() {
    const s = E.state;
    const actDef = D.ACTIONS.find((a) => a.id === s.activeAction) || D.ACTIONS[0];
    const pres = E.getActionPresentation(actDef);
    document.getElementById('activity').textContent = pres.title + (s.paused ? ' (Paused)' : '');
    document.getElementById('hint').textContent = pres.hint;
    const pct = Math.min(100, Math.floor(s.actionProgress));
    document.getElementById('progressText').textContent = `${pct}%`;
    document.getElementById('progressFill').style.width = `${pct}%`;
    document.getElementById('btnPauseActivity').textContent = s.paused ? '▶ Resume' : 'Ⅱ Pause';
  }

  function renderResourceSidebarValues() {
    const s = E.state;
    document.querySelectorAll('[data-res-val]').forEach((el) => {
      const k = el.dataset.resVal;
      const r = s.resources[k];
      if (!r) return;
      el.textContent = `${Math.floor(r.cur)}/${Math.floor(r.max)}`;
    });
    document.querySelectorAll('[data-res-bar]').forEach((el) => {
      const k = el.dataset.resBar;
      const r = s.resources[k];
      if (!r) return;
      const pct = r.max > 0 ? Math.min(100, (r.cur / r.max) * 100) : 0;
      el.style.width = `${pct.toFixed(1)}%`;
    });
    document.querySelectorAll('[data-mat-val]').forEach((el) => {
      const k = el.dataset.matVal;
      el.textContent = s.materials[k] || 0;
    });
  }

  function buildResourceSidebarStructure() {
    const s = E.state;
    const groups = [
      { title: '♥ Vitality', key: 'Vitality', items: ['health', 'stamina'] },
      { title: '✧ Mental', key: 'Mental', items: ['focus'] },
      { title: '◈ Energy', key: 'Energy', items: ['spirit', 'force'] },
      { title: '✥ Elemental energy', key: 'Elemental energy', items: ['wood', 'fire', 'earth', 'metal', 'water'] }
    ];

    let html = groups
      .map((g) => {
        const open = resourceGroupOpen[g.key] !== false;
        const inner = g.items
          .map((rk) => {
            const meta = D.RESOURCE_META[rk];
            const r = s.resources[rk];
            const pct = r.max > 0 ? Math.min(100, (r.cur / r.max) * 100) : 0;
            return `
              <button class="res resource-button" data-detail="${rk}" type="button">
                <span>${meta.name}</span><b data-res-val="${rk}">${Math.floor(r.cur)}/${Math.floor(r.max)}</b>
              </button>
              <div class="meter"><i class="${meta.cls}" data-res-bar="${rk}" style="width:${pct.toFixed(1)}%"></i></div>`;
          })
          .join('');
        return `
          <div class="rgroup">
            <button class="category" data-rcat="${g.key}" aria-expanded="${open}" type="button">${g.title} <b>${open ? '⌄' : '›'}</b></button>
            <div class="resource-items" ${open ? '' : 'hidden'}>${inner}</div>
          </div>`;
      })
      .join('');

    const matOpen = resourceGroupOpen.Materials !== false;
    const matItems = Object.keys(D.MATERIAL_META)
      .map((mk) => {
        const meta = D.MATERIAL_META[mk];
        return `<button class="res resource-button" data-detail="${mk}" type="button"><span>${meta.name}</span><b data-mat-val="${mk}">${s.materials[mk] || 0}</b></button>`;
      })
      .join('');

    html += `
      <div class="rgroup">
        <button class="category" data-rcat="Materials" aria-expanded="${matOpen}" type="button">▤ Materials <b>${matOpen ? '⌄' : '›'}</b></button>
        <div class="resource-items" ${matOpen ? '' : 'hidden'}>${matItems}</div>
      </div>`;

    document.getElementById('resourceGroups').innerHTML = html;
  }

  // --- Home Page ---
  function renderHome() {
    const s = E.state;
    const world = D.WORLDS[s.worldId];
    const loc = D.LOCATIONS[s.location];
    document.getElementById('homeSub').textContent = `TIER ${world.tier} · ${world.name.toUpperCase()}`;
    document.getElementById('homeTitle').textContent = loc.name;
    document.getElementById('homeEnv').textContent = loc.env;

    renderOngoingBar();

    // Dantian Focus Strip
    const chips = s.focusSlots
      .map((rId, idx) => {
        const r = D.ROUTINES[rId];
        return `<button class="slot-chip" data-open-slot="${idx}" type="button"><small>FOCUS ${idx + 1}</small> ${r ? r.name : 'Empty'}</button>`;
      })
      .join('');
    document.getElementById('dantianStrip').innerHTML =
      `<span class="strip-label">DANTIAN ROUTINES</span>${chips}<button class="link" style="padding:0;margin-left:auto" data-page-link="cultivation" type="button">Manage ↗</button>`;

    // Col 1: Instant Actions
    document.getElementById('colInstant').innerHTML = `
      <div class="actionlist">
        <button data-instant="rest" type="button"><span>☾ Rest</span><small>+HP/Stam</small></button>
        <button data-instant="inspect_area" type="button"><span>⌕ Inspect surroundings</span><small>Clues</small></button>
        <button data-instant="use_herb" type="button"><span>◇ Use Wild herb</span><small>${s.materials.wild_herbs || 0}</small></button>
        <button data-instant="use_talisman" type="button"><span>✦ Healing talisman</span><small>${s.materials.healing_talisman || 0}</small></button>
        <button data-instant="save_game" type="button"><span>▤ Save locally</span><small>Auto</small></button>
      </div>
      <div class="group">
        <button class="toggle" data-toggle="utilities" aria-expanded="${groupOpenState.utilities !== false}" type="button">${groupOpenState.utilities !== false ? '⌄' : '›'} Quick navigation <em>3</em></button>
        <div class="inside" ${groupOpenState.utilities !== false ? '' : 'hidden'}>
          <button data-page-link="combat" type="button">⚔ Tactical Combat <small>4-Col</small></button>
          <button data-page-link="world" type="button">◎ World &amp; Barrier <small>Tier ${world.tier}</small></button>
          <button data-page-link="inventory" type="button">▤ Export / Import <small>JSON</small></button>
        </div>
      </div>`;

    // Col 2: Continuous Activities (dynamic & morphing)
    const groups = [
      { id: 'cultivation', title: 'Cultivation' },
      { id: 'physical', title: 'Physical training' },
      { id: 'gathering', title: 'Gathering' },
      { id: 'research', title: 'Research & comprehension' },
      { id: 'special', title: 'Crafting & special' }
    ];
    const contHtml = groups
      .map((g) => {
        const list = D.ACTIONS.filter((a) => a.group === g.id && a.visible(s));
        if (list.length === 0) return '';
        const open = groupOpenState[g.id] !== false;
        const buttons = list
          .map((a) => {
            const pres = E.getActionPresentation(a);
            const active = s.activeAction === a.id;
            return `<button class="${active ? 'active-act' : ''}" data-continuous="${a.id}" type="button"><span>${esc(pres.title)}</span><small>${a.duration}s</small></button>`;
          })
          .join('');
        return `
          <div class="group">
            <button class="toggle" data-toggle="${g.id}" aria-expanded="${open}" type="button">${open ? '⌄' : '›'} ${g.title} <em>${list.length}</em></button>
            <div class="inside" ${open ? '' : 'hidden'}>${buttons}</div>
          </div>`;
      })
      .join('');
    document.getElementById('colContinuous').innerHTML = contHtml;

    // Col 3: Places & Facilities
    const worldLocs = world.locations.map((id) => D.LOCATIONS[id]);
    const openLocs = worldLocs.filter((l) => l.category === 'open');
    const specialLocs = worldLocs.filter((l) => l.category === 'special');
    const renderLocBtn = (l) => {
      const cur = s.location === l.id;
      return `<button class="${cur ? 'place-current' : ''}" data-travel="${l.id}" type="button"><span>${cur ? '⌖ ' : ''}${l.name}</span><small>${cur ? 'Here' : l.tag}</small></button>`;
    };

    document.getElementById('colPlaces').innerHTML = `
      <div class="group">
        <button class="toggle" data-toggle="places_open" aria-expanded="${groupOpenState.places_open}" type="button">${groupOpenState.places_open ? '⌄' : '›'} Open locations <em>${openLocs.length}</em></button>
        <div class="inside" ${groupOpenState.places_open ? '' : 'hidden'}>${openLocs.map(renderLocBtn).join('')}</div>
      </div>
      <div class="group">
        <button class="toggle" data-toggle="places_special" aria-expanded="${groupOpenState.places_special}" type="button">${groupOpenState.places_special ? '⌄' : '›'} Special locations <em>${specialLocs.length}</em></button>
        <div class="inside" ${groupOpenState.places_special ? '' : 'hidden'}>${specialLocs.map(renderLocBtn).join('')}</div>
      </div>
      <div class="group">
        <button class="toggle" data-toggle="facilities" aria-expanded="${groupOpenState.facilities}" type="button">${groupOpenState.facilities ? '⌄' : '›'} Local features <em>${loc.facilities.length}</em></button>
        <div class="inside" ${groupOpenState.facilities ? '' : 'hidden'}>
          ${loc.facilities.map((f) => `<button data-page-link="world" type="button"><span>${f}</span><small>Inspect</small></button>`).join('')}
        </div>
      </div>`;

    // Col 4: Recent Events
    const evHtml = s.events
      .slice(0, 7)
      .map(
        (ev) => `<p><time>${esc(ev.time)}</time>${esc(ev.text)}${ev.note ? `<b class="${ev.tone || ''}">${esc(ev.note)}</b>` : ''}</p>`
      )
      .join('');
    document.getElementById('colEvents').innerHTML = evHtml;
  }

  // --- Cultivation Tab ---
  function renderCultivation() {
    const s = E.state;
    const realm = D.REALMS[s.realmIndex];
    const next = D.REALMS[s.realmIndex + 1];
    const pct = Math.min(100, Math.round((s.essence / realm.essenceReq) * 100));
    const barrierBlocked = s.realmIndex === 3 && !s.unlockedWorlds.includes('mortal_continent');

    const slotCards = s.focusSlots
      .map((rId, idx) => {
        const r = D.ROUTINES[rId];
        return `
          <div class="sys-card highlight">
            <h3><span>Focus Slot ${idx + 1}: ${r.name}</span><span class="tag tag-gold">${r.tag}</span></h3>
            <p>${r.desc}</p>
            <div class="stat-row"><span>Bonus</span><b>${r.bonus}</b></div>
            <div class="btn-row"><button class="btn-sm" data-open-slot="${idx}" type="button">Change Routine</button></div>
          </div>`;
      })
      .join('');

    const allRoutines = Object.values(D.ROUTINES)
      .map((r) => {
        const slotIdx = s.focusSlots.indexOf(r.id);
        return `
          <div class="sys-card">
            <h3><span>${r.name}</span><span class="tag ${slotIdx !== -1 ? 'tag-green' : ''}">${slotIdx !== -1 ? 'Active Slot ' + (slotIdx + 1) : r.tag}</span></h3>
            <p>${r.desc}</p>
            <div class="btn-row">
              <button class="btn-sm" data-assign-slot="0" data-routine-id="${r.id}" type="button">Set Slot 1</button>
              <button class="btn-sm" data-assign-slot="1" data-routine-id="${r.id}" type="button">Set Slot 2</button>
              ${s.maxFocusSlots >= 3 ? `<button class="btn-sm" data-assign-slot="2" data-routine-id="${r.id}" type="button">Set Slot 3</button>` : ''}
            </div>
          </div>`;
      })
      .join('');

    document.getElementById('cultivation').innerHTML = `
      <div class="sys-header">
        <div><div class="sys-kicker">REALM &amp; DANTIAN</div><h1 class="sys-title">Cultivation</h1><p>Channel Dantian Focus Slots alongside active actions to sustain stamina, mental focus, and Qi.</p></div>
        <span class="tag tag-gold">${realm.name}</span>
      </div>
      <div class="sys-card highlight" style="margin-bottom:8px">
        <h3><span>Realm Progress: ${realm.name}</span><b>${Math.floor(s.essence)} / ${realm.essenceReq} Essence</b></h3>
        <div class="meter" style="height:7px"><i class="spirit" style="width:${pct}%"></i></div>
        <p>${next ? `Next Realm: <b>${next.name}</b> (+${next.lifespanBonus}y Lifespan, x${next.powerMult} Combat Power)` : 'Highest v0.1 realm achieved.'}</p>
        ${barrierBlocked ? '<p style="color:#e6a3ad">Tier 1 Pocket Realm Sky-Seal blocks Foundation Establishment. Break the World Barrier in the World tab!</p>' : ''}
        <div class="btn-row">
          <button class="btn-sm btn-gold" id="btnBreakthrough" ${!next || barrierBlocked || s.essence < realm.essenceReq ? 'disabled' : ''} type="button">Attempt Breakthrough</button>
          ${barrierBlocked ? '<button class="btn-sm" data-page-link="world" type="button">Go to World Barrier ↗</button>' : ''}
        </div>
      </div>
      <div class="sys-kicker" style="margin:4px 0 6px">ACTIVE DANTIAN FOCUS SLOTS (${s.focusSlots.length} / ${s.maxFocusSlots})</div>
      <div class="sys-grid" style="margin-bottom:8px">${slotCards}</div>
      <div class="sys-kicker" style="margin:4px 0 6px">ALL DANTIAN ROUTINES</div>
      <div class="sys-grid">${allRoutines}</div>`;
  }

  // --- Character Tab ---
  function renderCharacter() {
    const s = E.state;
    const realm = D.REALMS[s.realmIndex];
    const skillCards = Object.entries(D.SKILLS_META)
      .map(([k, meta]) => {
        const sk = s.skills[k];
        const pct = Math.min(100, Math.round((sk.xp / sk.req) * 100));
        return `
          <div class="sys-card">
            <h3><span>${meta.name}</span><span class="tag tag-gold">Lv.${sk.level}</span></h3>
            <p>${meta.desc}</p>
            <div class="stat-row"><span>Practice Progress</span><b>${Math.floor(sk.xp)} / ${sk.req} XP</b></div>
            <div class="meter"><i class="force" style="width:${pct}%"></i></div>
          </div>`;
      })
      .join('');

    document.getElementById('character').innerHTML = `
      <div class="sys-header">
        <div><div class="sys-kicker">CULTIVATOR PROFILE</div><h1 class="sys-title">Character (Life #${s.life})</h1><p>Every attribute and proficiency grows directly through repetition and usage.</p></div>
        <span class="tag tag-gold">${s.fate.name}</span>
      </div>
      <div class="sys-grid" style="margin-bottom:8px">
        <div class="sys-card highlight">
          <h3><span>Fate &amp; Spirit Root</span><span class="tag">${s.fate.rarity}</span></h3>
          <p>${s.fate.desc}</p>
          <div class="stat-row"><span>Realm</span><b>${realm.name}</b></div>
          <div class="stat-row"><span>Age / Lifespan</span><b>${Math.floor(s.ageYears)} / ${Math.floor(s.maxLifespan)} years</b></div>
          <div class="stat-row"><span>Combat Power</span><b>${E.getPlayerCombatPower()}</b></div>
        </div>
        <div class="sys-card">
          <h3><span>Life Milestones</span><span class="tag">Current Run</span></h3>
          <div class="stat-row"><span>Actions Completed</span><b>${s.stats.actionsDone}</b></div>
          <div class="stat-row"><span>Battles Won</span><b>${s.stats.battlesWon}</b></div>
          <div class="stat-row"><span>Breakthroughs</span><b>${s.stats.breakthroughs}</b></div>
          <div class="stat-row"><span>Karma Pending on Samsara</span><b>+${E.calculateKarmaGained()}</b></div>
        </div>
      </div>
      <div class="sys-kicker" style="margin:4px 0 6px">LEARN-BY-DOING PROFICIENCIES</div>
      <div class="sys-grid">${skillCards}</div>`;
  }

  // --- Connections Tab ---
  function renderConnections() {
    const s = E.state;
    const compCards = Object.values(D.COMPANIONS)
      .map((c) => {
        const st = s.companions[c.id];
        return `
          <div class="sys-card ${st.unlocked && st.active ? 'highlight' : ''}">
            <h3><span>${c.name}</span><span class="tag ${st.unlocked ? 'tag-green' : ''}">${st.unlocked ? c.type : 'Locked'}</span></h3>
            <p><b>Active Skill:</b> ${c.skillName} — ${c.skillDesc}</p>
            <p><b>Team Aura:</b> ${c.auraName} (${c.auraDesc})</p>
            ${
              st.unlocked
                ? `<div class="stat-row"><span>Formation Column</span><b>${st.row === 'front' ? 'Frontline' : 'Backline'}</b></div>
                   <div class="btn-row">
                     <button class="btn-sm ${st.active ? 'btn-gold' : ''}" data-toggle-comp="${c.id}" type="button">${st.active ? 'Active in Squad' : 'Deploy to Squad'}</button>
                     <button class="btn-sm" data-set-row="${c.id}" data-row="${st.row === 'front' ? 'back' : 'front'}" type="button">Move to ${st.row === 'front' ? 'Backline' : 'Frontline'}</button>
                   </div>`
                : `<p style="color:#d4b879">${c.unlockText}</p>
                   <div class="btn-row"><button class="btn-sm btn-gold" data-recruit="${c.id}" type="button">Recruit / Assemble</button></div>`
            }
          </div>`;
      })
      .join('');

    document.getElementById('connections').innerHTML = `
      <div class="sys-header">
        <div><div class="sys-kicker">SQUAD &amp; SPIRIT BONDS</div><h1 class="sys-title">Connections</h1><p>Recruit constructs, spirit beasts, and sword wisps. Every unit adds an Active Skill and Team-Wide Aura.</p></div>
        <button class="btn-sm" data-set-row="player" data-row="${s.playerRow === 'front' ? 'back' : 'front'}" type="button">You: ${s.playerRow === 'front' ? 'Frontline' : 'Backline'} (Swap)</button>
      </div>
      <div class="sys-grid">${compCards}</div>`;
  }

  // --- Combat Tab (4-Column Battlefield) ---
  function renderStatusBadges(statuses) {
    const buffCodes = ['REG', 'SHD', 'SWD+'];
    const debuffCodes = ['BRN', 'PSN', 'BLD'];
    const entries = Object.entries(statuses || {}).filter(([, v]) => v > 0);
    if (entries.length === 0) return '';
    return entries
      .map(([code, stacks]) => {
        const cls = buffCodes.includes(code) ? 'st-buff' : debuffCodes.includes(code) ? 'st-debuff' : 'st-ctrl';
        return `<span class="status-badge ${cls}">${code}${stacks > 1 ? ' ' + stacks : ''}</span>`;
      })
      .join('');
  }

  function renderUnitCard(u) {
    const hpPct = u.maxHp > 0 ? Math.max(0, Math.min(100, (u.hp / u.maxHp) * 100)) : 0;
    const enPct = u.maxEnergy > 0 ? Math.max(0, Math.min(100, (u.energy / u.maxEnergy) * 100)) : 0;
    const acting = E.combat.active && E.combat.actingUnitUid === u.uid ? 'acting' : '';
    const dead = u.hp <= 0 ? 'dead' : '';
    return `
      <div class="unit-card ${acting} ${dead}">
        <div class="unit-top"><b>${esc(u.name)}</b><small>${esc(u.role)}</small></div>
        <div class="unit-bars">
          <div class="unit-bar-row"><span>HP</span><div class="meter"><i class="health" style="width:${hpPct.toFixed(0)}%"></i></div><span>${Math.max(0, Math.round(u.hp))}</span></div>
          <div class="unit-bar-row"><span>EN</span><div class="meter"><i class="spirit" style="width:${enPct.toFixed(0)}%"></i></div><span>${Math.max(0, Math.round(u.energy))}</span></div>
        </div>
        <div class="status-row">${renderStatusBadges(u.statuses)}</div>
      </div>`;
  }

  function renderCombat() {
    const c = E.combat;
    if (!c.active && c.allies.length === 0) {
      E.previewEncounter(c.encounterId);
    } else if (!c.active && !c.finished) {
      E.previewEncounter(c.encounterId);
    }

    const enc = D.ENCOUNTERS[c.encounterId] || D.ENCOUNTERS.feral_boar;
    const pwr = E.getPlayerCombatPower();
    const canSweep = !c.active && pwr >= enc.recPower * 1.55;

    const encOpts = Object.values(D.ENCOUNTERS)
      .map((e) => {
        const locName = D.LOCATIONS[e.location] ? D.LOCATIONS[e.location].name : '';
        return `<option value="${e.id}" ${e.id === c.encounterId ? 'selected' : ''}>${e.name} (${locName} · Rec ${e.recPower})</option>`;
      })
      .join('');

    const allyBack = c.allies.filter((u) => u.row === 'back');
    const allyFront = c.allies.filter((u) => u.row === 'front');
    const enemyFront = c.enemies.filter((u) => u.row === 'front');
    const enemyBack = c.enemies.filter((u) => u.row === 'back');

    const aurasHtml = [
      ...c.auras.ally.map((a) => `<span class="aura-pill" style="border-color:#345b4a;color:#9ed4b3">Ally Aura: ${esc(a)}</span>`),
      ...c.auras.enemy.map((a) => `<span class="aura-pill" style="border-color:#693943;color:#e7a5af">Enemy Aura: ${esc(a)}</span>`)
    ].join('');

    document.getElementById('combat').innerHTML = `
      <div class="sys-header">
        <div><div class="sys-kicker">4-COLUMN TACTICAL BATTLEFIELD</div><h1 class="sys-title">Combat</h1><p>Melee hits Frontline first; Backline casts ranged/support skills. Defeat at 0 HP triggers Samsara unless you Retreat.</p></div>
        <span class="tag tag-gold">Your Power: ${pwr}</span>
      </div>
      <div class="combat-toolbar">
        <select id="encounterSelect" ${c.active ? 'disabled' : ''}>${encOpts}</select>
        <div class="btn-row" style="margin:0">
          <button class="btn-sm btn-gold" id="btnStartCombat" ${c.active ? 'disabled' : ''} type="button">⚔ ${c.finished ? 'Fight Again' : 'Start Battle'}</button>
          <button class="btn-sm" id="btnSweepCombat" ${!canSweep ? 'disabled' : ''} title="Requires 1.55x Encounter Power" type="button">⚡ Sweep</button>
          <button class="btn-sm btn-danger" id="btnRetreatCombat" ${!c.active ? 'disabled' : ''} type="button">↩ Retreat</button>
        </div>
        <div class="speed-group">
          <button class="btn-sm ${c.speed === 1 ? 'active' : ''}" data-spd="1" type="button">1x</button>
          <button class="btn-sm ${c.speed === 2 ? 'active' : ''}" data-spd="2" type="button">2x</button>
          <button class="btn-sm ${c.speed === 'instant' ? 'active' : ''}" data-spd="instant" type="button">Instant</button>
        </div>
      </div>
      <div class="aura-bar">${aurasHtml}</div>
      <div class="combat-board">
        <section class="combat-col ally-col"><header><b>Player Backline</b><small>Support/Ranged</small></header>${allyBack.length ? allyBack.map(renderUnitCard).join('') : '<p class="empty">Empty</p>'}</section>
        <section class="combat-col ally-col"><header><b>Player Frontline</b><small>Vanguard</small></header>${allyFront.length ? allyFront.map(renderUnitCard).join('') : '<p class="empty">Empty</p>'}</section>
        <section class="combat-col enemy-col"><header><b>Enemy Frontline</b><small>Target 1st</small></header>${enemyFront.length ? enemyFront.map(renderUnitCard).join('') : '<p class="empty">Broken</p>'}</section>
        <section class="combat-col enemy-col"><header><b>Enemy Backline</b><small>Ranged</small></header>${enemyBack.length ? enemyBack.map(renderUnitCard).join('') : '<p class="empty">Empty</p>'}</section>
      </div>
      <div class="combat-log">${c.log.length ? c.log.map((l) => `<div>${esc(l)}</div>`).join('') : '<div>Ready for combat. Select an encounter and press Start Battle.</div>'}</div>`;
  }

  // --- Inventory & Save Tab ---
  function renderInventory() {
    const s = E.state;
    const matRows = Object.entries(D.MATERIAL_META)
      .map(([k, m]) => {
        const qty = s.materials[k] || 0;
        const usable = ['wild_herbs', 'pure_water', 'healing_talisman'].includes(k);
        return `
          <div class="sys-card">
            <h3><span>${m.name}</span><span class="tag tag-gold">x${qty}</span></h3>
            <p>${m.desc}</p>
            ${usable ? `<div class="btn-row"><button class="btn-sm" data-use-mat="${k}" ${qty < 1 ? 'disabled' : ''} type="button">Use 1</button></div>` : ''}
          </div>`;
      })
      .join('');

    document.getElementById('inventory').innerHTML = `
      <div class="sys-header">
        <div><div class="sys-kicker">STORAGE &amp; PERSISTENCE</div><h1 class="sys-title">Inventory &amp; Saves</h1><p>Materials, consumables, and offline JSON save backup.</p></div>
        <span class="tag tag-green">Auto-save Active</span>
      </div>
      <div class="sys-card highlight" style="margin-bottom:8px">
        <h3><span>Save Management (LocalStorage + JSON)</span><span class="tag">Offline-First</span></h3>
        <p>Your progress auto-saves every 5 seconds in browser storage. Export JSON to move saves between devices or Acode.</p>
        <div class="btn-row">
          <button class="btn-sm btn-gold" data-instant="save_game" type="button">Save Now</button>
          <button class="btn-sm" id="btnExportSave" type="button">Export JSON</button>
          <button class="btn-sm" id="btnImportSave" type="button">Import JSON</button>
          <button class="btn-sm btn-danger" id="btnHardReset" type="button">Hard Reset</button>
        </div>
      </div>
      <div class="sys-grid">${matRows}</div>`;
  }

  // --- World & Barrier Tab ---
  function renderWorld() {
    const s = E.state;
    const curWorld = D.WORLDS[s.worldId];
    const t2Unlocked = s.unlockedWorlds.includes('mortal_continent');

    const worldTabs = Object.values(D.WORLDS)
      .map((w) => {
        const unl = s.unlockedWorlds.includes(w.id);
        return `<button class="btn-sm ${s.worldId === w.id ? 'btn-gold' : ''}" data-switch-world="${w.id}" ${!unl ? 'disabled' : ''} type="button">Tier ${w.tier}: ${w.name} ${unl ? '' : '(Locked)'}</button>`;
      })
      .join('');

    const locCards = curWorld.locations
      .map((id) => {
        const l = D.LOCATIONS[id];
        const here = s.location === id;
        return `
          <div class="sys-card ${here ? 'highlight' : ''}">
            <h3><span>${l.name}</span><span class="tag ${here ? 'tag-gold' : ''}">${here ? 'Current' : l.tag}</span></h3>
            <p>${l.desc}</p>
            <div class="stat-row"><span>Qi Density</span><b>x${l.qiDensity.toFixed(2)}</b></div>
            <div class="stat-row"><span>Features</span><b>${l.facilities.join(', ')}</b></div>
            <div class="btn-row"><button class="btn-sm ${here ? '' : 'btn-gold'}" data-travel="${l.id}" ${here ? 'disabled' : ''} type="button">${here ? 'Currently Here' : 'Travel Here'}</button></div>
          </div>`;
      })
      .join('');

    const barrierCards = D.BARRIER_PATHS.map((bp) => {
      const checks = bp.checks(s);
      const allOk = checks.every((c) => c.ok);
      return `
        <div class="sys-card ${allOk && !t2Unlocked ? 'highlight' : ''}">
          <h3><span>${bp.name}</span><span class="tag tag-gold">${bp.style}</span></h3>
          <p>${bp.desc}</p>
          ${checks
            .map(
              (c) =>
                `<div class="stat-row"><span style="color:${c.ok ? '#97d1ad' : '#91a2b6'}">${c.ok ? '✓' : '○'} ${c.label}</span><b style="color:${c.ok ? '#97d1ad' : '#e6a3ad'}">${c.ok ? 'Ready' : 'Needed'}</b></div>`
            )
            .join('')}
          <div class="btn-row">
            <button class="btn-sm btn-gold" data-break-barrier="${bp.id}" ${t2Unlocked || !allOk ? 'disabled' : ''} type="button">
              ${t2Unlocked ? 'Tier 2 Unlocked' : 'Break World Barrier'}
            </button>
          </div>
        </div>`;
    }).join('');

    document.getElementById('world').innerHTML = `
      <div class="sys-header">
        <div><div class="sys-kicker">COSMIC TIERS &amp; OPEN REALMS</div><h1 class="sys-title">World Map</h1><p>${curWorld.desc}</p></div>
        <div class="btn-row" style="margin:0">${worldTabs}<span class="tag">Tier 3: Star Systems (Soon)</span></div>
      </div>
      <div class="sys-grid" style="margin-bottom:8px">${locCards}</div>
      <div class="sys-kicker" style="margin:6px 0">TIER 1 → TIER 2 WORLD BARRIER ASCENSION (2 DISTINCT PATHS)</div>
      <div class="sys-grid">${barrierCards}</div>`;
  }

  // --- Knowledge Tab ---
  function renderKnowledge() {
    const s = E.state;
    const cards = s.knowledge
      .map((kid) => {
        const k = D.KNOWLEDGE[kid];
        if (!k) return '';
        return `
          <div class="sys-card">
            <h3><span>${k.title}</span><span class="tag tag-gold">${k.category}</span></h3>
            <p>${k.text}</p>
          </div>`;
      })
      .join('');
    document.getElementById('knowledge').innerHTML = `
      <div class="sys-header">
        <div><div class="sys-kicker">LORE &amp; DISCOVERIES</div><h1 class="sys-title">Knowledge</h1><p>Secrets uncovered through sensing Qi, inspecting locations, and deciphering runes.</p></div>
        <span class="tag">${s.knowledge.length} / ${Object.keys(D.KNOWLEDGE).length} Entries</span>
      </div>
      <div class="sys-grid">${cards}</div>`;
  }

  // --- Techniques Tab ---
  function renderTechniques() {
    const s = E.state;
    const cards = Object.values(D.TECHNIQUES)
      .map((def) => {
        const st = s.techniques[def.id];
        const cost = E.getTechCost(def.id);
        const costText = Object.entries(cost)
          .map(([k, v]) => `${v} ${D.RESOURCE_META[k].name}`)
          .join(', ');
        const equipped = s.equippedTech === def.id;
        const pct = Math.min(100, Math.round((st.xp / st.req) * 100));
        return `
          <div class="sys-card ${equipped ? 'highlight' : ''}">
            <h3><span>${def.name}</span><span class="tag ${st.unlocked ? 'tag-gold' : ''}">${st.unlocked ? 'Tier ' + st.level : 'Undiscovered'}</span></h3>
            <p>${def.desc}</p>
            <p style="color:#8fb69d">${def.effectText}</p>
            ${
              st.unlocked
                ? `<div class="stat-row"><span>Role / Element</span><b>${def.role} (${def.element})</b></div>
                   <div class="stat-row"><span>Scaled Power / Cost</span><b>${E.getTechPower(def.id)} PWR · ${costText}</b></div>
                   <div class="stat-row"><span>Usage Mastery (${st.uses} casts)</span><b>${Math.floor(st.xp)} / ${st.req} XP</b></div>
                   <div class="meter"><i class="spirit" style="width:${pct}%"></i></div>
                   <div class="btn-row">
                     <button class="btn-sm ${equipped ? 'btn-gold' : ''}" data-equip-tech="${def.id}" ${equipped ? 'disabled' : ''} type="button">${equipped ? 'Equipped in Combat' : 'Equip in Combat'}</button>
                   </div>`
                : `<p style="color:#d4b879">Unlock via Martial Drills, Old Shrine Runes, or Sealed Sword Stele.</p>`
            }
          </div>`;
      })
      .join('');

    document.getElementById('techniques').innerHTML = `
      <div class="sys-header">
        <div><div class="sys-kicker">USAGE-SCALING ARTS</div><h1 class="sys-title">Cultivation Techniques</h1><p>Casting techniques in Martial Drills or Combat increases their Tier, boosts power, and permanently lowers Qi cost.</p></div>
        <span class="tag tag-gold">Equipped: ${D.TECHNIQUES[s.equippedTech].name}</span>
      </div>
      <div class="sys-grid">${cards}</div>`;
  }

  // --- Ritual / Samsara Tab ---
  function renderRitual() {
    const s = E.state;
    const leg = s.legacy;
    const pend = s.pendingSamsara;

    if (pend) {
      const draftHtml = pend.draft
        .map(
          (f) => `
          <div class="sys-card highlight">
            <h3><span>${f.name}</span><span class="tag tag-gold">${f.rarity}</span></h3>
            <p>${f.desc}</p>
            <div class="btn-row" style="margin-top:auto">
              <button class="btn-sm btn-gold" data-choose-fate="${f.id}" type="button">Accept Fate &amp; Reincarnate</button>
            </div>
          </div>`
        )
        .join('');

      document.getElementById('ritual').innerHTML = `
        <div class="sys-header">
          <div><div class="sys-kicker">SAMSARA CROSSING</div><h1 class="sys-title">Choose Your Next Fate</h1><p>Reason: <b>${esc(pend.reason)}</b> · Earned <b>+${pend.karmaGained} Karma</b> and carried partial technique comprehension.</p></div>
          <span class="tag tag-gold">Life #${s.life} -> #${s.life + 1}</span>
        </div>
        <div class="sys-grid-3">${draftHtml}</div>`;
      return;
    }

    const compCost = 25 + (leg.imprints.comprehensionBoost || 0) * 15;
    const lifeCost = 30 + (leg.imprints.lifespanBoost || 0) * 20;
    const pastRows = (leg.pastLives || [])
      .map(
        (p) =>
          `<div class="stat-row"><span>Life #${p.life} · ${p.fate} (${p.realm}, Age ${p.age})</span><b>+${p.karma} Karma (${p.reason})</b></div>`
      )
      .join('');

    document.getElementById('ritual').innerHTML = `
      <div class="sys-header">
        <div><div class="sys-kicker">SAMSARA &amp; LEGACY</div><h1 class="sys-title">Ritual</h1><p>Death or voluntary Samsara awards Karma, carries over 60% technique tiers, and offers a 3-choice Fate draft.</p></div>
        <span class="tag tag-gold">Karma: ${leg.karma}</span>
      </div>
      <div class="sys-grid" style="margin-bottom:8px">
        <div class="sys-card highlight">
          <h3><span>Legacy Imprints</span><span class="tag tag-gold">${leg.karma} Karma</span></h3>
          <div class="stat-row"><span>Comprehension Echo (Lv.${leg.imprints.comprehensionBoost || 0})</span><button class="btn-sm" data-buy-imprint="comp" type="button">+10% XP (${compCost} K)</button></div>
          <div class="stat-row"><span>Longevity Vein (Lv.${leg.imprints.lifespanBoost || 0})</span><button class="btn-sm" data-buy-imprint="lifespan" type="button">+15y Life (${lifeCost} K)</button></div>
          <div class="stat-row"><span>Third Dantian Focus Slot</span><button class="btn-sm btn-gold" data-buy-imprint="slot" ${leg.extraSlot ? 'disabled' : ''} type="button">${leg.extraSlot ? 'Unlocked' : 'Awaken (60 K)'}</button></div>
        </div>
        <div class="sys-card">
          <h3><span>Enter Samsara Cycle</span><span class="tag">+${E.calculateKarmaGained()} Karma Preview</span></h3>
          <p>End this mortal life willingly to bank Karma, preserve partial technique mastery, and draft a new Spirit Root.</p>
          <div class="btn-row"><button class="btn-sm btn-danger" id="btnTriggerSamsara" type="button">☯ Trigger Reincarnation</button></div>
        </div>
      </div>
      <div class="sys-card">
        <h3><span>Past Lives Chronicle</span><span class="tag">${(leg.pastLives || []).length} Recorded</span></h3>
        ${pastRows || '<p class="empty">This is your first mortal cycle.</p>'}
      </div>`;
  }

  // --- Records Tab ---
  function renderRecords() {
    const s = E.state;
    const rows = s.events
      .map(
        (ev) =>
          `<div class="stat-row"><span><small style="color:#7c90a6">[${esc(ev.time)}]</small> ${esc(ev.text)}</span><b class="${ev.tone || ''}">${esc(ev.note || '')}</b></div>`
      )
      .join('');
    document.getElementById('records').innerHTML = `
      <div class="sys-header">
        <div><div class="sys-kicker">CHRONICLES</div><h1 class="sys-title">Records</h1><p>Full timeline of breakthroughs, discoveries, and battles in Life #${s.life}.</p></div>
        <span class="tag">${s.events.length} Events</span>
      </div>
      <div class="sys-card">${rows}</div>`;
  }

  function renderActiveSystemPage() {
    if (currentPage === 'home') renderHome();
    else if (currentPage === 'cultivation') renderCultivation();
    else if (currentPage === 'character') renderCharacter();
    else if (currentPage === 'connections') renderConnections();
    else if (currentPage === 'combat') renderCombat();
    else if (currentPage === 'inventory') renderInventory();
    else if (currentPage === 'world') renderWorld();
    else if (currentPage === 'knowledge') renderKnowledge();
    else if (currentPage === 'techniques') renderTechniques();
    else if (currentPage === 'ritual') renderRitual();
    else if (currentPage === 'records') renderRecords();
  }

  // --- Event Delegation ---
  document.getElementById('nav').addEventListener('click', (e) => {
    const b = e.target.closest('[data-page]');
    if (b) switchPage(b.dataset.page);
  });

  document.addEventListener('click', (e) => {
    // Resource category accordion
    const cat = e.target.closest('[data-rcat]');
    if (cat) {
      const key = cat.dataset.rcat;
      const open = cat.getAttribute('aria-expanded') === 'true';
      resourceGroupOpen[key] = !open;
      cat.setAttribute('aria-expanded', String(!open));
      cat.nextElementSibling.hidden = open;
      cat.querySelector('b').textContent = open ? '›' : '⌄';
      return;
    }

    // Home column group toggle
    const tog = e.target.closest('[data-toggle]');
    if (tog) {
      const key = tog.dataset.toggle;
      const open = tog.getAttribute('aria-expanded') === 'true';
      groupOpenState[key] = !open;
      tog.setAttribute('aria-expanded', String(!open));
      tog.nextElementSibling.hidden = open;
      tog.innerHTML = (open ? '› ' : '⌄ ') + tog.innerHTML.slice(2);
      return;
    }

    const pLink = e.target.closest('[data-page-link]');
    if (pLink) {
      switchPage(pLink.dataset.pageLink);
      return;
    }

    const detailBtn = e.target.closest('[data-detail]');
    if (detailBtn) {
      openDetailModal(detailBtn.dataset.detail);
      return;
    }

    const contBtn = e.target.closest('[data-continuous]');
    if (contBtn) {
      E.setAction(contBtn.dataset.continuous);
      toast('Started: ' + contBtn.querySelector('span').textContent);
      return;
    }

    const instBtn = e.target.closest('[data-instant]');
    if (instBtn) {
      const msg = E.instantAction(instBtn.dataset.instant);
      if (msg) toast(msg);
      return;
    }

    const actBtn = e.target.closest('[data-action]');
    if (actBtn) {
      const msg = E.instantAction(actBtn.dataset.action);
      if (msg) toast(msg);
      return;
    }

    const travelBtn = e.target.closest('[data-travel]');
    if (travelBtn) {
      const res = E.travel(travelBtn.dataset.travel);
      if (res && res.msg) toast(res.msg);
      return;
    }

    const slotBtn = e.target.closest('[data-open-slot]');
    if (slotBtn) {
      openRoutinePicker(Number(slotBtn.dataset.openSlot));
      return;
    }

    const pickRoutine = e.target.closest('[data-pick-routine]');
    if (pickRoutine) {
      E.setFocusSlot(selectedSlotEdit, pickRoutine.dataset.pickRoutine);
      closeModal();
      toast('Dantian Focus Slot updated');
      return;
    }

    const assignBtn = e.target.closest('[data-assign-slot]');
    if (assignBtn) {
      E.setFocusSlot(Number(assignBtn.dataset.assignSlot), assignBtn.dataset.routineId);
      toast('Dantian Focus Slot updated');
      return;
    }

    const useMat = e.target.closest('[data-use-mat]');
    if (useMat) {
      const k = useMat.dataset.useMat;
      const map = { wild_herbs: 'use_herb', pure_water: 'use_water', healing_talisman: 'use_talisman' };
      const msg = E.instantAction(map[k]);
      if (msg) toast(msg);
      if (document.getElementById('backdrop').classList.contains('open')) openDetailModal(k);
      return;
    }

    if (e.target.id === 'btnPauseActivity') {
      E.togglePause();
      return;
    }

    if (e.target.id === 'btnInspectActivity') {
      const act = D.ACTIONS.find((a) => a.id === E.state.activeAction);
      if (act) {
        const pres = E.getActionPresentation(act);
        openModal('ACTIVITY DETAILS', pres.title, `<div class="detail"><div><b>Duration</b><strong>${act.duration}s</strong></div><p>${pres.hint}</p></div>`);
      }
      return;
    }

    if (e.target.id === 'btnBreakthrough') {
      const res = E.attemptBreakthrough();
      toast(res.msg);
      return;
    }

    const barrierBtn = e.target.closest('[data-break-barrier]');
    if (barrierBtn) {
      const res = E.attemptBarrierPath(barrierBtn.dataset.breakBarrier);
      toast(res.msg);
      return;
    }

    const worldBtn = e.target.closest('[data-switch-world]');
    if (worldBtn) {
      const wId = worldBtn.dataset.switchWorld;
      const w = D.WORLDS[wId];
      if (w && E.state.unlockedWorlds.includes(wId)) {
        E.state.worldId = wId;
        E.travel(w.locations[0]);
      }
      return;
    }

    const recruitBtn = e.target.closest('[data-recruit]');
    if (recruitBtn) {
      const res = E.recruitCompanion(recruitBtn.dataset.recruit);
      toast(res.msg);
      return;
    }

    const toggleComp = e.target.closest('[data-toggle-comp]');
    if (toggleComp) {
      E.toggleCompanionActive(toggleComp.dataset.toggleComp);
      return;
    }

    const rowBtn = e.target.closest('[data-set-row]');
    if (rowBtn) {
      E.setUnitRow(rowBtn.dataset.setRow, rowBtn.dataset.row);
      return;
    }

    const equipTech = e.target.closest('[data-equip-tech]');
    if (equipTech) {
      E.state.equippedTech = equipTech.dataset.equipTech;
      E.notify('all');
      toast('Equipped ' + D.TECHNIQUES[E.state.equippedTech].name);
      return;
    }

    if (e.target.id === 'btnStartCombat') {
      E.startCombat(E.combat.encounterId);
      return;
    }
    if (e.target.id === 'btnSweepCombat') {
      const res = E.sweepCombat(E.combat.encounterId);
      toast(res.msg);
      return;
    }
    if (e.target.id === 'btnRetreatCombat') {
      E.retreatCombat();
      return;
    }
    const spdBtn = e.target.closest('[data-spd]');
    if (spdBtn) {
      const raw = spdBtn.dataset.spd;
      E.setCombatSpeed(raw === 'instant' ? 'instant' : Number(raw));
      return;
    }

    const buyImp = e.target.closest('[data-buy-imprint]');
    if (buyImp) {
      const res = E.buyLegacyImprint(buyImp.dataset.buyImprint);
      toast(res.msg);
      return;
    }

    if (e.target.id === 'btnTriggerSamsara') {
      E.triggerSamsara('Voluntary Samsara Crossing');
      return;
    }

    const fateBtn = e.target.closest('[data-choose-fate]');
    if (fateBtn) {
      E.completeReincarnation(fateBtn.dataset.chooseFate);
      toast('Reborn into a new life!');
      return;
    }

    if (e.target.id === 'btnExportSave') {
      const json = E.exportSave();
      try {
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `endless-paths-life${E.state.life}.json`;
        a.click();
        URL.revokeObjectURL(url);
      } catch (err) {
        // fallback to modal copy
      }
      openModal(
        'SAVE BACKUP',
        'Export JSON Save',
        `<p style="font-size:9px;color:#91a4b9">File download triggered. You can also copy the raw JSON below:</p><textarea readonly onclick="this.select()">${esc(json)}</textarea>`
      );
      return;
    }

    if (e.target.id === 'btnImportSave') {
      openModal(
        'RESTORE SAVE',
        'Import JSON Save',
        `<p style="font-size:9px;color:#91a4b9">Choose a .json file or paste exported save text below:</p>
         <div class="btn-row"><button class="btn-sm" id="btnPickImportFile" type="button">Choose .json File</button></div>
         <textarea id="importJsonText" placeholder="Paste Endless Paths JSON here..."></textarea>
         <div class="btn-row"><button class="btn-sm btn-gold" id="btnConfirmImport" type="button">Load Save</button></div>`
      );
      return;
    }

    if (e.target.id === 'btnPickImportFile') {
      document.getElementById('importFileInput').click();
      return;
    }

    if (e.target.id === 'btnConfirmImport') {
      const txt = document.getElementById('importJsonText').value.trim();
      const res = E.importSave(txt);
      toast(res.msg);
      if (res.ok) closeModal();
      return;
    }

    if (e.target.id === 'btnHardReset') {
      openModal(
        'CONFIRM RESET',
        'Erase All Progress?',
        `<p style="font-size:10px;color:#e6a3ad">This clears your local save, current life, and Karma legacy permanently.</p>
         <div class="btn-row"><button class="btn-sm btn-danger" id="btnConfirmHardReset" type="button">Yes, Reset Everything</button><button class="btn-sm" onclick="document.getElementById('close').click()" type="button">Cancel</button></div>`
      );
      return;
    }

    if (e.target.id === 'btnConfirmHardReset') {
      E.hardReset();
      closeModal();
      toast('Fresh journey started');
      return;
    }
  });

  document.addEventListener('change', (e) => {
    if (e.target.id === 'encounterSelect') {
      E.previewEncounter(e.target.value);
      renderCombat();
    }
    if (e.target.id === 'importFileInput' && e.target.files[0]) {
      const reader = new FileReader();
      reader.onload = () => {
        const res = E.importSave(reader.result);
        toast(res.msg);
        if (res.ok) closeModal();
      };
      reader.readAsText(e.target.files[0]);
      e.target.value = '';
    }
  });

  document.getElementById('close').onclick = closeModal;
  document.getElementById('backdrop').onclick = (e) => {
    if (e.target.id === 'backdrop') closeModal();
  };

  document.getElementById('collapse').onclick = () => {
    const r = document.getElementById('rightSidebar');
    const isPortraitStack = window.matchMedia('(max-width: 760px) and (orientation: portrait), (max-width: 520px)').matches;
    const hide = !r.classList.contains('collapsed');
    r.classList.toggle('collapsed', hide);
    r.querySelector('.rscroll').hidden = hide;
    r.querySelector('.inventory').hidden = hide;
    if (isPortraitStack) {
      r.querySelector('.rhead div').hidden = false;
      r.style.width = '';
      document.getElementById('collapse').textContent = hide ? '⌄' : '⌃';
    } else {
      r.querySelector('.rhead div').hidden = hide;
      r.style.width = hide ? '34px' : '';
      document.getElementById('collapse').textContent = hide ? '‹' : '›';
    }
  };

  document.getElementById('mobileResBtn').onclick = () => {
    const r = document.getElementById('rightSidebar');
    if (r.classList.contains('collapsed')) {
      document.getElementById('collapse').click();
    }
    r.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // --- Bootstrap & Subscription ---
  E.init();
  buildResourceSidebarStructure();
  renderTopBar();
  renderHome();

  E.subscribe((state, dirtyType) => {
    if (state.pendingSamsara && currentPage !== 'ritual') {
      switchPage('ritual');
    }
    renderTopBar();
    renderResourceSidebarValues();

    if (dirtyType === 'save') {
      const si = document.getElementById('saveIndicator');
      if (si) si.textContent = '● Saved just now';
      return;
    }

    if (dirtyType === 'tick') {
      if (currentPage === 'home') {
        renderOngoingBar();
      } else if (currentPage === 'combat') {
        renderCombat();
      } else if (currentPage === 'cultivation' && state.dayTicks % 5 === 0) {
        renderCultivation();
      }
      return;
    }

    if (dirtyType === 'action') {
      if (currentPage === 'home') renderHome();
      return;
    }

    if (dirtyType === 'combat') {
      if (currentPage === 'combat') renderCombat();
      return;
    }

    renderActiveSystemPage();
  });
})(window);
