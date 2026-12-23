(function (global) {
  'use strict';

  const SAVE_KEY = 'endless_paths_save_v1';
  const D = global.EP_DATA;

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function pickRandomFates(count) {
    const pool = [...D.FATES];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, count);
  }

  function createInitialState(legacyInput, chosenFate) {
    const legacy = legacyInput || {
      karma: 0,
      totalLives: 0,
      imprints: { comprehensionBoost: 0, lifespanBoost: 0, startingTechXp: 0 },
      pastLives: [],
      extraSlot: false
    };
    const fate = chosenFate || D.FATES[0];
    const b = fate.bonuses || {};
    const maxHealth = 120 + (b.maxHealth || 0);
    const maxStamina = 100 + (b.maxStamina || 0);
    const maxFocus = 100 + (b.maxFocus || 0);
    const maxSpirit = 100 + (b.maxSpirit || 0);
    const maxForce = 50 + (b.maxForce || 0);
    const maxWood = 100 + (b.maxWood || 0);
    const maxFire = 80 + (b.maxFire || 0);
    const maxEarth = 100 + (b.maxEarth || 0);
    const maxMetal = 60 + (b.maxMetal || 0);
    const maxWater = 120 + (b.maxWater || 0);
    const extraLife = (b.lifespanBonus || 0) + (legacy.imprints.lifespanBoost || 0) * 15;

    const techniques = {};
    Object.keys(D.TECHNIQUES).forEach((id) => {
      const carry = legacy.imprints.techLevels && legacy.imprints.techLevels[id] ? legacy.imprints.techLevels[id] : 1;
      techniques[id] = {
        id,
        unlocked: id === 'azure_leaf_palm',
        level: id === 'azure_leaf_palm' ? Math.max(1, carry) : 1,
        xp: 0,
        req: 40 + (Math.max(1, carry) - 1) * 28,
        uses: 0
      };
    });

    const skills = {};
    Object.keys(D.SKILLS_META).forEach((k) => {
      skills[k] = { level: 1, xp: 0, req: 35 };
    });

    return {
      version: 1,
      life: (legacy.totalLives || 0) + 1,
      worldId: 'azurewood_realm',
      unlockedWorlds: ['azurewood_realm'],
      location: 'azurewood_outskirts',
      realmIndex: 0,
      essence: 0,
      ageYears: 18,
      maxLifespan: 80 + extraLife,
      dayTicks: 0,
      activeAction: 'meditation',
      actionProgress: 0,
      paused: false,
      focusSlots: legacy.extraSlot
        ? ['breathing_circulation', 'meridian_recovery', 'five_element_attunement']
        : ['breathing_circulation', 'meridian_recovery'],
      maxFocusSlots: legacy.extraSlot ? 3 : 2,
      resources: {
        health: { cur: maxHealth, max: maxHealth },
        stamina: { cur: Math.round(maxStamina * 0.8), max: maxStamina },
        focus: { cur: Math.round(maxFocus * 0.75), max: maxFocus },
        spirit: { cur: Math.round(maxSpirit * 0.85), max: maxSpirit },
        force: { cur: Math.round(maxForce * 0.7), max: maxForce },
        wood: { cur: Math.round(maxWood * 0.45), max: maxWood },
        fire: { cur: Math.round(maxFire * 0.25), max: maxFire },
        earth: { cur: Math.round(maxEarth * 0.35), max: maxEarth },
        metal: { cur: Math.round(maxMetal * 0.2), max: maxMetal },
        water: { cur: Math.round(maxWater * 0.5), max: maxWater }
      },
      materials: {
        wild_herbs: 3 + (b.startHerbs || 0),
        firewood: 2,
        pure_water: 2,
        iron_scrap: 1,
        spirit_fragments: 1,
        sword_shards: 0,
        healing_talisman: 1
      },
      skills,
      techniques,
      equippedTech: 'azure_leaf_palm',
      playerRow: 'front',
      companions: {
        azure_puppet: { unlocked: false, active: false, row: 'front' },
        mist_fox: { unlocked: false, active: false, row: 'back' },
        sword_wisp: { unlocked: false, active: false, row: 'back' }
      },
      flags: {
        outskirtsInspected: false,
        streamInspected: false,
        shrineInspected: false,
        tombInspected: false,
        sensedSwordIntent: false,
        riftDiscovered: false,
        guardianDefeated: false
      },
      knowledge: ['pocket_realm_sky'],
      events: [
        {
          time: 'Y18 · Spring',
          text: `Life #${(legacy.totalLives || 0) + 1} begins (${fate.name}).`,
          note: 'Azurewood Pocket Realm',
          tone: 'gold'
        }
      ],
      stats: {
        actionsDone: 0,
        battlesWon: 0,
        breakthroughs: 0
      },
      fate,
      legacy,
      pendingSamsara: null
    };
  }

  const Engine = {
    state: null,
    listeners: [],
    combat: {
      active: false,
      finished: false,
      victory: null,
      encounterId: 'feral_boar',
      speed: 1,
      turnTickAcc: 0,
      turnCount: 0,
      actingUnitUid: null,
      allies: [],
      enemies: [],
      auras: { ally: [], enemy: [] },
      log: []
    },
    lastSaveTs: Date.now(),

    init() {
      const loaded = this.loadFromStorage();
      if (!loaded) {
        this.state = createInitialState();
        this.saveToStorage();
      }
      this.startLoop();
    },

    subscribe(fn) {
      this.listeners.push(fn);
    },

    notify(dirtyType) {
      this.listeners.forEach((fn) => fn(this.state, dirtyType || 'all'));
    },

    formatClock() {
      const s = this.state;
      const seasons = ['Spring', 'Summer', 'Autumn', 'Winter'];
      const phases = ['Dawn', 'Day', 'Dusk', 'Night'];
      const yearTicks = 900; // 90 seconds per game year at 10 ticks/sec
      const inYear = s.dayTicks % yearTicks;
      const seasonIdx = Math.floor((inYear / yearTicks) * 4) % 4;
      const phaseIdx = Math.floor((inYear / (yearTicks / 16)) % 4);
      return `Y${Math.floor(s.ageYears)} · ${seasons[seasonIdx]} · ${phases[phaseIdx]}`;
    },

    log(text, tone, note) {
      const entry = {
        time: this.formatClock(),
        text,
        note: note || '',
        tone: tone || ''
      };
      this.state.events.unshift(entry);
      if (this.state.events.length > 80) {
        this.state.events.length = 80;
      }
    },

    addRes(key, amount) {
      const r = this.state.resources[key];
      if (!r) return;
      r.cur = clamp(r.cur + amount, 0, r.max);
    },

    raiseCap(key, amount) {
      const r = this.state.resources[key];
      if (!r) return;
      r.max = Math.round((r.max + amount) * 100) / 100;
      if (amount > 0) {
        r.cur = clamp(r.cur + amount * 0.25, 0, r.max);
      }
    },

    addEssence(amount) {
      const s = this.state;
      const realm = D.REALMS[s.realmIndex];
      const cap = realm ? realm.essenceReq : 9999;
      s.essence = Math.min(cap * 1.25, Math.round((s.essence + amount) * 10) / 10);
    },

    gainSkill(skillId, xpAmount) {
      const s = this.state;
      const sk = s.skills[skillId];
      if (!sk) return;
      const b = s.fate.bonuses || {};
      let mult = 1 + (s.legacy.imprints.comprehensionBoost || 0) * 0.1;
      if (skillId === 'woodcutting' && b.woodcuttingMult) mult *= b.woodcuttingMult;
      if (skillId === 'swordArt' && b.swordMult) mult *= b.swordMult;
      if (skillId === 'comprehension' && b.compMult) mult *= b.compMult;
      if (skillId === 'physique' && b.physMult) mult *= b.physMult;
      if (s.focusSlots.includes('breathing_circulation') && ['physique', 'woodcutting'].includes(skillId)) mult *= 1.25;
      if (s.focusSlots.includes('meridian_recovery') && ['comprehension', 'arrayLore', 'spiritSense'].includes(skillId)) mult *= 1.25;

      sk.xp += xpAmount * mult;
      while (sk.xp >= sk.req) {
        sk.xp -= sk.req;
        sk.level += 1;
        sk.req = Math.round(sk.req * 1.38);
        const meta = D.SKILLS_META[skillId];
        this.log(`${meta.name} reached Lv.${sk.level}!`, 'gold', 'Skill growth');
        if (skillId === 'physique') this.raiseCap('health', 12);
        if (skillId === 'spiritSense') this.raiseCap('spirit', 10);
        if (skillId === 'comprehension') this.raiseCap('focus', 10);
        if (skillId === 'martial') this.raiseCap('force', 8);
      }
    },

    getTechCost(techId) {
      const def = D.TECHNIQUES[techId];
      const st = this.state.techniques[techId];
      if (!def || !st) return {};
      const reduction = Math.min(0.45, (st.level - 1) * 0.05);
      const out = {};
      Object.entries(def.baseCost).forEach(([k, v]) => {
        out[k] = Math.max(2, Math.round(v * (1 - reduction)));
      });
      return out;
    },

    getTechPower(techId) {
      const def = D.TECHNIQUES[techId];
      const st = this.state.techniques[techId];
      if (!def || !st) return 15;
      const realm = D.REALMS[this.state.realmIndex];
      const skillBonus =
        1 +
        this.state.skills.martial.level * 0.08 +
        this.state.skills.swordArt.level * 0.06 +
        (st.level - 1) * 0.16;
      return Math.round(def.basePower * skillBonus * (realm ? realm.powerMult : 1));
    },

    trainTechnique(techId, xpAmount) {
      const st = this.state.techniques[techId];
      const def = D.TECHNIQUES[techId];
      if (!st || !def) return '';
      let mult = 1;
      if (this.state.focusSlots.includes('martial_heart_pulse')) mult *= 1.25;
      st.uses += 1;
      st.xp += xpAmount * mult;
      let msg = `${def.name} +${Math.round(xpAmount * mult)} XP`;
      while (st.xp >= st.req && st.level < 10) {
        st.xp -= st.req;
        st.level += 1;
        st.req = Math.round(st.req * 1.45);
        this.log(`${def.name} ascended to Tier ${st.level}! Qi cost reduced.`, 'gold', 'Technique mastery');
        msg = `${def.name} -> Tier ${st.level}!`;
      }
      return msg;
    },

    unlockTechnique(techId) {
      const st = this.state.techniques[techId];
      const def = D.TECHNIQUES[techId];
      if (st && !st.unlocked) {
        st.unlocked = true;
        this.log(`Comprehended new technique: ${def.name}!`, 'gold', 'Technique unlocked');
      }
    },

    unlockKnowledge(kid) {
      if (!this.state.knowledge.includes(kid) && D.KNOWLEDGE[kid]) {
        this.state.knowledge.push(kid);
      }
    },

    getActionPresentation(actDef) {
      const m = actDef.morph ? actDef.morph(this.state) : null;
      return {
        title: (m && m.title) || actDef.baseTitle,
        hint: (m && m.hint) || actDef.baseHint,
        mult: (m && m.mult) || 1
      };
    },

    setAction(actionId) {
      const def = D.ACTIONS.find((a) => a.id === actionId);
      if (!def || !def.visible(this.state)) return;
      if (this.state.activeAction !== actionId) {
        this.state.activeAction = actionId;
        this.state.actionProgress = 0;
      }
      this.state.paused = false;
      this.notify('action');
    },

    togglePause() {
      this.state.paused = !this.state.paused;
      this.notify('action');
    },

    setFocusSlot(slotIndex, routineId) {
      const s = this.state;
      if (slotIndex < 0 || slotIndex >= s.maxFocusSlots || !D.ROUTINES[routineId]) return;
      const existingIdx = s.focusSlots.indexOf(routineId);
      if (existingIdx !== -1 && existingIdx !== slotIndex) {
        // swap cleanly
        const prev = s.focusSlots[slotIndex];
        s.focusSlots[slotIndex] = routineId;
        s.focusSlots[existingIdx] = prev;
      } else {
        s.focusSlots[slotIndex] = routineId;
      }
      this.notify('all');
    },

    travel(locId) {
      const loc = D.LOCATIONS[locId];
      if (!loc) return;
      if (!this.state.unlockedWorlds.includes(loc.tier)) {
        return { ok: false, msg: 'Break the World Barrier to reach this Cosmic Tier.' };
      }
      this.state.location = locId;
      // If active action is no longer visible here, fallback to meditation
      const curDef = D.ACTIONS.find((a) => a.id === this.state.activeAction);
      if (!curDef || !curDef.visible(this.state)) {
        this.state.activeAction = 'meditation';
        this.state.actionProgress = 0;
      }
      this.log(`Arrived at ${loc.name}.`, '', loc.tag);
      this.saveToStorage();
      this.notify('all');
      return { ok: true, msg: `Traveled to ${loc.name}` };
    },

    instantAction(name) {
      const s = this.state;
      if (name === 'rest') {
        this.addRes('health', s.resources.health.max * 0.35);
        this.addRes('stamina', s.resources.stamina.max * 0.45);
        this.addRes('focus', s.resources.focus.max * 0.4);
        this.addRes('spirit', s.resources.spirit.max * 0.2);
        this.dayTicks += 15;
        this.log('Rested briefly. Health, Stamina & Focus recovered.', '', 'Recovery');
        this.notify('all');
        return 'Rested and recovered vitality';
      }
      if (name === 'inspect_area') {
        const loc = D.LOCATIONS[s.location];
        if (s.location === 'azurewood_outskirts' && !s.flags.outskirtsInspected) {
          s.flags.outskirtsInspected = true;
          s.materials.wild_herbs += 2;
          this.log('Found sheltered wild herbs along the pine roots (+2 Wild herbs).', 'gold', 'Inspection');
        } else if (s.location === 'whispering_stream' && !s.flags.streamInspected) {
          s.flags.streamInspected = true;
          s.materials.iron_scrap += 2;
          this.log('Spotted heavy dark ore glinting in the shallows! Extract River Iron unlocked.', 'gold', 'Inspection');
        } else if (s.location === 'old_shrine' && !s.flags.shrineInspected) {
          s.flags.shrineInspected = true;
          this.unlockKnowledge('shrine_array_clue');
          this.log('Cleared moss from the Old Shrine altar—spatial runes hum faintly!', 'gold', 'Discovery');
        } else if (s.location === 'sealed_sword_tomb' && !s.flags.tombInspected) {
          s.flags.tombInspected = true;
          s.flags.sensedSwordIntent = true;
          this.unlockKnowledge('sword_tomb_clue');
          this.log('Ancient sword stele identified! Comprehend Sword Stele unlocked.', 'gold', 'Discovery');
        } else {
          this.addRes('focus', 5);
          this.log(`Surveyed ${loc.name}: ${loc.env}.`, '', 'Survey');
        }
        this.notify('all');
        return `Inspected ${loc.name}`;
      }
      if (name === 'use_herb') {
        if (s.materials.wild_herbs < 1) return 'No Wild herbs available';
        s.materials.wild_herbs -= 1;
        this.addRes('health', 28);
        this.addRes('stamina', 20);
        this.log('Consumed Wild herbs (+28 Health, +20 Stamina).', '', 'Consumable');
        this.notify('all');
        return 'Used 1 Wild herb';
      }
      if (name === 'use_talisman') {
        if (s.materials.healing_talisman < 1) return 'No Healing talisman available';
        s.materials.healing_talisman -= 1;
        this.addRes('health', 55);
        this.addRes('stamina', 25);
        this.addRes('spirit', 18);
        this.log('Activated Healing talisman (+55 Health, +25 Stamina, +18 Spirit).', 'gold', 'Talisman');
        this.notify('all');
        return 'Activated Healing talisman';
      }
      if (name === 'use_water') {
        if (s.materials.pure_water < 1) return 'No Spirit water available';
        s.materials.pure_water -= 1;
        this.addRes('water', 35);
        this.addRes('focus', 20);
        this.log('Drank Spirit water (+35 Water, +20 Focus).', '', 'Consumable');
        this.notify('all');
        return 'Drank Spirit water';
      }
      if (name === 'save_game') {
        this.saveToStorage();
        this.notify('save');
        return 'Progress saved locally';
      }
      return '';
    },

    attemptBreakthrough() {
      const s = this.state;
      const curRealm = D.REALMS[s.realmIndex];
      const nextRealm = D.REALMS[s.realmIndex + 1];
      if (!nextRealm) return { ok: false, msg: 'Highest realm in v0.1 reached.' };
      if (s.realmIndex === 3 && !s.unlockedWorlds.includes('mortal_continent')) {
        return { ok: false, msg: 'Break the Tier 1 World Barrier first to enter Foundation Establishment!' };
      }
      if (s.essence < curRealm.essenceReq) {
        return { ok: false, msg: `Need ${Math.ceil(curRealm.essenceReq - s.essence)} more Essence.` };
      }
      s.essence -= curRealm.essenceReq;
      s.realmIndex += 1;
      s.maxLifespan += nextRealm.lifespanBonus;
      s.stats.breakthroughs += 1;
      ['health', 'stamina', 'focus', 'spirit', 'force'].forEach((k) => {
        this.raiseCap(k, 18);
        s.resources[k].cur = s.resources[k].max;
      });
      this.log(`Breakthrough! Ascended to ${nextRealm.name} (+${nextRealm.lifespanBonus}y Lifespan).`, 'gold', 'Realm Breakthrough');
      this.saveToStorage();
      this.notify('all');
      return { ok: true, msg: `Ascended to ${nextRealm.name}!` };
    },

    attemptBarrierPath(pathId) {
      const s = this.state;
      const path = D.BARRIER_PATHS.find((p) => p.id === pathId);
      if (!path) return { ok: false, msg: 'Invalid barrier path.' };
      if (s.unlockedWorlds.includes('mortal_continent')) {
        return { ok: false, msg: 'Tier 1 World Barrier already shattered.' };
      }
      const checks = path.checks(s);
      const failed = checks.find((c) => !c.ok);
      if (failed) {
        return { ok: false, msg: `Missing requirement: ${failed.label}` };
      }
      path.execute(s);
      s.unlockedWorlds.push('mortal_continent');
      s.worldId = 'mortal_continent';
      s.location = 'verdant_market';
      this.unlockKnowledge('mortal_continent_arrival');
      this.log(`World Barrier broken via ${path.name}! Entered Tier 2: Mortal Continent.`, 'gold', 'Cosmic Ascension');
      this.saveToStorage();
      this.notify('all');
      return { ok: true, msg: 'Ascended to Tier 2: Mortal Continent!' };
    },

    recruitCompanion(compId) {
      const s = this.state;
      const def = D.COMPANIONS[compId];
      const st = s.companions[compId];
      if (!def || !st || st.unlocked) return { ok: false, msg: 'Cannot recruit.' };
      for (const [mat, qty] of Object.entries(def.cost)) {
        if ((s.materials[mat] || 0) < qty) {
          return { ok: false, msg: `Need ${qty} ${D.MATERIAL_META[mat].name}.` };
        }
      }
      for (const [mat, qty] of Object.entries(def.cost)) {
        s.materials[mat] -= qty;
      }
      st.unlocked = true;
      st.active = true;
      this.log(`${def.name} joined your formation (${def.type})!`, 'gold', 'New Companion');
      this.saveToStorage();
      this.notify('all');
      return { ok: true, msg: `${def.name} recruited!` };
    },

    toggleCompanionActive(compId) {
      const st = this.state.companions[compId];
      if (!st || !st.unlocked) return;
      st.active = !st.active;
      this.notify('all');
    },

    setUnitRow(id, row) {
      if (id === 'player') {
        this.state.playerRow = row;
      } else if (this.state.companions[id]) {
        this.state.companions[id].row = row;
      }
      this.notify('all');
    },

    // --- 4-Column Tactical Combat ---
    getPlayerCombatPower() {
      const s = this.state;
      const realm = D.REALMS[s.realmIndex];
      let pwr =
        40 +
        s.skills.physique.level * 12 +
        s.skills.martial.level * 14 +
        s.skills.swordArt.level * 12 +
        this.getTechPower(s.equippedTech) * 1.4;
      pwr *= realm ? realm.powerMult : 1;
      Object.entries(s.companions).forEach(([id, st]) => {
        if (st.unlocked && st.active) {
          const c = D.COMPANIONS[id];
          pwr += c.hp * 0.25 + c.atk * 2.2 + c.def * 1.5;
        }
      });
      return Math.round(pwr);
    },

    buildAllyRoster() {
      const s = this.state;
      const realm = D.REALMS[s.realmIndex];
      const b = s.fate.bonuses || {};
      const techDef = D.TECHNIQUES[s.equippedTech];
      const baseAtk = Math.round(
        (16 + s.skills.physique.level * 3 + s.skills.martial.level * 4 + (b.atkBonus || 0)) *
          (realm ? realm.powerMult : 1) *
          (s.focusSlots.includes('martial_heart_pulse') ? 1.1 : 1)
      );
      const baseDef = 5 + s.skills.physique.level * 2;
      const playerUnit = {
        uid: 'ally_player',
        id: 'player',
        name: 'You (Cultivator)',
        role: techDef.name,
        side: 'ally',
        row: s.playerRow || 'front',
        hp: Math.max(10, Math.round(s.resources.health.cur)),
        maxHp: Math.round(s.resources.health.max),
        energy: Math.round(s.resources.spirit.cur),
        maxEnergy: Math.round(s.resources.spirit.max),
        atk: baseAtk,
        def: baseDef,
        spd: 12 + Math.floor(s.skills.martial.level / 2),
        skillName: techDef.name,
        auraDesc: `${D.ROUTINES[s.focusSlots[0]].name}`,
        statuses: {}
      };
      const list = [playerUnit];
      Object.entries(s.companions).forEach(([cid, cst]) => {
        if (cst.unlocked && cst.active) {
          const def = D.COMPANIONS[cid];
          list.push({
            uid: `ally_${cid}`,
            id: cid,
            name: def.name,
            role: def.type,
            side: 'ally',
            row: cst.row || def.defaultRow,
            hp: def.hp,
            maxHp: def.hp,
            energy: def.energy,
            maxEnergy: def.energy,
            atk: def.atk,
            def: def.def,
            spd: def.spd,
            skillName: def.skillName,
            auraDesc: def.auraName,
            auraData: def.aura,
            statuses: {}
          });
        }
      });
      return list;
    },

    previewEncounter(encounterId) {
      if (this.combat.active) return;
      this.combat.encounterId = encounterId;
      this.combat.allies = this.buildAllyRoster();
      const enc = D.ENCOUNTERS[encounterId] || D.ENCOUNTERS.feral_boar;
      this.combat.enemies = enc.enemies.map((e, idx) => ({
        uid: `enemy_${idx}`,
        name: e.name,
        role: e.row === 'front' ? 'Frontline' : 'Backline',
        side: 'enemy',
        row: e.row,
        hp: e.hp,
        maxHp: e.hp,
        energy: e.energy,
        maxEnergy: e.energy,
        atk: e.atk,
        def: e.def,
        spd: e.spd,
        skillName: e.skill,
        skillType: e.skillType,
        statusSpec: e.status,
        auraDesc: e.aura,
        statuses: {}
      }));
      this.combat.auras = {
        ally: this.combat.allies.map((u) => u.auraDesc),
        enemy: this.combat.enemies.map((u) => u.auraDesc)
      };
    },

    startCombat(encounterId) {
      const enc = D.ENCOUNTERS[encounterId || this.combat.encounterId] || D.ENCOUNTERS.feral_boar;
      this.previewEncounter(enc.id);
      const c = this.combat;
      c.active = true;
      c.finished = false;
      c.victory = null;
      c.turnCount = 0;
      c.turnTickAcc = 0;
      c.actingUnitUid = null;
      c.log = [`Battle started: ${enc.name}!`];

      // Apply start-of-battle team auras
      let startShield = 0;
      let startSwd = 0;
      let teamHpPct = 0;
      let teamDefPct = 0;
      let teamAtkPct = 0;
      c.allies.forEach((u) => {
        if (u.auraData) {
          startShield += u.auraData.startShield || 0;
          startSwd += u.auraData.startSwd || 0;
          teamHpPct += u.auraData.teamHpPct || 0;
          teamDefPct += u.auraData.teamDefPct || 0;
          teamAtkPct += u.auraData.teamAtkPct || 0;
        }
      });
      c.allies.forEach((u) => {
        if (teamHpPct > 0) {
          const add = Math.round(u.maxHp * teamHpPct);
          u.maxHp += add;
          u.hp += add;
        }
        u.def = Math.round(u.def * (1 + teamDefPct));
        u.atk = Math.round(u.atk * (1 + teamAtkPct));
        if (startShield > 0) u.statuses.SHD = startShield;
        if (startSwd > 0) u.statuses['SWD+'] = startSwd;
      });

      if (c.speed === 'instant') {
        this.resolveCombatInstant();
      }
      this.notify('combat');
    },

    sweepCombat(encounterId) {
      const enc = D.ENCOUNTERS[encounterId || this.combat.encounterId];
      if (!enc) return { ok: false, msg: 'No encounter selected.' };
      if (this.getPlayerCombatPower() < enc.recPower * 1.55) {
        return { ok: false, msg: `Need ${Math.round(enc.recPower * 1.55)} Combat Power to Sweep (current: ${this.getPlayerCombatPower()}).` };
      }
      this.grantEncounterRewards(enc, true);
      this.notify('all');
      return { ok: true, msg: `Swept ${enc.name}!` };
    },

    retreatCombat() {
      if (!this.combat.active || this.combat.finished) return;
      const player = this.combat.allies.find((u) => u.id === 'player');
      if (player) {
        this.state.resources.health.cur = Math.max(10, player.hp);
      }
      this.combat.active = false;
      this.combat.finished = true;
      this.combat.log.unshift('Retreated safely to camp.');
      this.log('Retreated from combat to recover.', '', 'Combat');
      this.notify('all');
    },

    setCombatSpeed(spd) {
      this.combat.speed = spd;
      if (spd === 'instant' && this.combat.active && !this.combat.finished) {
        this.resolveCombatInstant();
      }
      this.notify('combat');
    },

    resolveCombatInstant() {
      let guard = 0;
      while (this.combat.active && !this.combat.finished && guard < 80) {
        this.stepCombatTurn();
        guard++;
      }
    },

    applyStatus(unit, code, stacks) {
      unit.statuses[code] = Math.min(9, (unit.statuses[code] || 0) + stacks);
    },

    dealDamage(target, rawDmg) {
      let dmg = Math.max(2, Math.round(rawDmg - target.def * 0.45));
      if (target.statuses.SHD && target.statuses.SHD > 0) {
        const absorbed = Math.min(dmg, target.statuses.SHD * 14);
        const usedStacks = Math.ceil(absorbed / 14);
        target.statuses.SHD = Math.max(0, target.statuses.SHD - usedStacks);
        if (target.statuses.SHD === 0) delete target.statuses.SHD;
        dmg = Math.max(1, dmg - absorbed);
      }
      target.hp = Math.max(0, target.hp - dmg);
      return dmg;
    },

    pickTarget(opponents, rule) {
      const alive = opponents.filter((u) => u.hp > 0);
      if (alive.length === 0) return [];
      const front = alive.filter((u) => u.row === 'front');
      const back = alive.filter((u) => u.row === 'back');
      if (rule === 'all_front') {
        return front.length > 0 ? front : back;
      }
      if (rule === 'any') {
        return back.length > 0 ? [back[0]] : [front[0]];
      }
      // front_first (melee rule)
      return front.length > 0 ? [front[0]] : [back[0]];
    },

    stepCombatTurn() {
      const c = this.combat;
      if (!c.active || c.finished) return;
      const aliveAllies = c.allies.filter((u) => u.hp > 0);
      const aliveEnemies = c.enemies.filter((u) => u.hp > 0);
      if (aliveAllies.length === 0 || aliveEnemies.length === 0) {
        this.finishCombat(aliveAllies.length > 0);
        return;
      }

      const allAlive = [...aliveAllies, ...aliveEnemies].sort((a, b) => b.spd - a.spd);
      const actor = allAlive[c.turnCount % allAlive.length];
      c.turnCount += 1;
      c.actingUnitUid = actor.uid;

      // Status ticks at start of unit turn
      if (actor.statuses.REG) {
        const heal = actor.statuses.REG * 7;
        actor.hp = Math.min(actor.maxHp, actor.hp + heal);
        actor.statuses.REG -= 1;
        if (actor.statuses.REG <= 0) delete actor.statuses.REG;
      }
      ['BRN', 'PSN', 'BLD'].forEach((dot) => {
        if (actor.statuses[dot]) {
          const dotDmg = actor.statuses[dot] * 5;
          actor.hp = Math.max(0, actor.hp - dotDmg);
          actor.statuses[dot] -= 1;
          if (actor.statuses[dot] <= 0) delete actor.statuses[dot];
        }
      });

      if (actor.hp <= 0) {
        c.log.unshift(`${actor.name} succumbed to status effects.`);
        this.checkCombatEnd();
        return;
      }

      if (actor.statuses.STN) {
        actor.statuses.STN -= 1;
        if (actor.statuses.STN <= 0) delete actor.statuses.STN;
        c.log.unshift(`${actor.name} is Stunned (STN) and cannot act!`);
        return;
      }

      const opponents = actor.side === 'ally' ? c.enemies : c.allies;
      const allies = actor.side === 'ally' ? c.allies : c.enemies;
      const silenced = !!actor.statuses.SIL;
      if (silenced) {
        actor.statuses.SIL -= 1;
        if (actor.statuses.SIL <= 0) delete actor.statuses.SIL;
      }

      if (actor.id === 'player') {
        const techId = this.state.equippedTech;
        const techDef = D.TECHNIQUES[techId];
        const power = this.getTechPower(techId);
        if (!silenced && actor.energy >= 12) {
          actor.energy = Math.max(0, actor.energy - 12);
          this.trainTechnique(techId, 8);
          const targets = this.pickTarget(opponents, techDef.targetRule);
          const swdBonus = (actor.statuses['SWD+'] || 0) * 6;
          targets.forEach((t) => {
            const dealt = this.dealDamage(t, power + swdBonus);
            c.log.unshift(`You cast ${techDef.name} -> ${t.name} (-${dealt} HP)`);
            if (techId === 'flowing_mist_slash') this.applyStatus(t, 'BLD', 1);
            if (techId === 'ember_lotus_art') this.applyStatus(t, 'BRN', 1);
            if (techId === 'void_cleaving_intent' && Math.random() < 0.45) this.applyStatus(t, 'STN', 1);
          });
          if (techId === 'azure_leaf_palm') this.applyStatus(actor, 'SHD', 1);
          if (techId === 'flowing_mist_slash') this.applyStatus(actor, 'SWD+', 1);
          if (techId === 'ember_lotus_art') {
            const hurtAlly = allies.filter((u) => u.hp > 0).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
            if (hurtAlly) this.applyStatus(hurtAlly, 'REG', 1);
          }
          if (techId === 'void_cleaving_intent' && actor.statuses['SWD+']) delete actor.statuses['SWD+'];
        } else {
          actor.energy = Math.min(actor.maxEnergy, actor.energy + 10);
          const t = this.pickTarget(opponents, 'front_first')[0];
          if (t) {
            const dealt = this.dealDamage(t, actor.atk);
            c.log.unshift(`You strike ${t.name} (-${dealt} HP) [+10 Energy]`);
          }
        }
      } else if (actor.id === 'mist_fox' && !silenced && actor.energy >= 18) {
        actor.energy -= 18;
        const hurt = allies.filter((u) => u.hp > 0).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
        if (hurt) {
          const heal = Math.round(22 * 1.2);
          hurt.hp = Math.min(hurt.maxHp, hurt.hp + heal);
          this.applyStatus(hurt, 'REG', 2);
          c.log.unshift(`${actor.name} casts Spirit Dew Mist -> ${hurt.name} (+${heal} HP, REG)`);
        }
      } else if (actor.side === 'ally') {
        const rule = actor.id === 'sword_wisp' ? 'any' : 'front_first';
        const t = this.pickTarget(opponents, rule)[0];
        if (t) {
          const dealt = this.dealDamage(t, actor.atk * (silenced ? 0.8 : 1.15));
          c.log.unshift(`${actor.name} uses ${silenced ? 'Basic Strike' : actor.skillName} -> ${t.name} (-${dealt} HP)`);
          if (!silenced && actor.id === 'azure_puppet') this.applyStatus(actor, 'SHD', 2);
          if (!silenced && actor.id === 'sword_wisp') this.applyStatus(t, 'BLD', 1);
        }
      } else {
        // Enemy turn
        const rule = actor.skillType && actor.skillType.startsWith('ranged') ? 'any' : 'front_first';
        const t = this.pickTarget(opponents, rule)[0];
        if (t) {
          const dealt = this.dealDamage(t, actor.atk);
          c.log.unshift(`${actor.name} uses ${actor.skillName} -> ${t.name} (-${dealt} HP)`);
          if (!silenced && actor.statusSpec) {
            if (actor.statusSpec.id === 'SHD') this.applyStatus(actor, 'SHD', actor.statusSpec.stacks);
            else if (Math.random() < 0.6) this.applyStatus(t, actor.statusSpec.id, actor.statusSpec.stacks);
          }
        }
      }

      if (c.log.length > 30) c.log.length = 30;
      this.checkCombatEnd();
    },

    checkCombatEnd() {
      const c = this.combat;
      const aliveAllies = c.allies.filter((u) => u.hp > 0);
      const aliveEnemies = c.enemies.filter((u) => u.hp > 0);
      if (aliveEnemies.length === 0) {
        this.finishCombat(true);
      } else if (aliveAllies.length === 0 || (c.allies[0] && c.allies[0].hp <= 0)) {
        this.finishCombat(false);
      }
    },

    grantEncounterRewards(enc, isSweep) {
      const s = this.state;
      this.addEssence(enc.rewards.essence);
      Object.entries(enc.rewards.materials || {}).forEach(([k, v]) => {
        s.materials[k] = (s.materials[k] || 0) + v;
      });
      if (enc.rewards.flag) {
        s.flags[enc.rewards.flag] = true;
      }
      s.stats.battlesWon += 1;
      const lootText = Object.entries(enc.rewards.materials || {})
        .map(([k, v]) => `+${v} ${D.MATERIAL_META[k].name}`)
        .join(', ');
      this.log(
        `${isSweep ? 'Swept' : 'Defeated'} ${enc.name}! +${enc.rewards.essence} Essence, ${lootText}`,
        'gold',
        isSweep ? 'Combat Sweep' : 'Victory'
      );
    },

    finishCombat(won) {
      const c = this.combat;
      c.active = false;
      c.finished = true;
      c.victory = won;
      const player = c.allies.find((u) => u.id === 'player');
      if (won) {
        if (player) {
          this.state.resources.health.cur = Math.max(10, player.hp);
        }
        const enc = D.ENCOUNTERS[c.encounterId];
        if (enc) this.grantEncounterRewards(enc, false);
        c.log.unshift('Victory! Rewards claimed.');
        this.saveToStorage();
      } else {
        this.state.resources.health.cur = 0;
        c.log.unshift('Defeated! Your mortal vessel collapses...');
        this.triggerSamsara('Defeated in Combat');
      }
      this.notify('all');
    },

    // --- Samsara Reincarnation ---
    calculateKarmaGained() {
      const s = this.state;
      return Math.max(
        10,
        s.realmIndex * 25 +
          s.stats.battlesWon * 4 +
          s.knowledge.length * 6 +
          (s.unlockedWorlds.includes('mortal_continent') ? 50 : 0) +
          Math.floor(s.stats.actionsDone / 10)
      );
    },

    triggerSamsara(reason) {
      if (this.state.pendingSamsara) return;
      this.state.paused = true;
      const karmaGained = this.calculateKarmaGained();
      this.state.pendingSamsara = {
        reason: reason || 'Voluntary Samsara Ritual',
        karmaGained,
        draft: pickRandomFates(3)
      };
      this.log(`Samsara Awakening (${reason}): +${karmaGained} Karma ready for next life.`, 'gold', 'Reincarnation');
      this.saveToStorage();
      this.notify('all');
    },

    buyLegacyImprint(kind) {
      const leg = this.state.legacy;
      if (kind === 'comp') {
        const cost = 25 + (leg.imprints.comprehensionBoost || 0) * 15;
        if (leg.karma < cost) return { ok: false, msg: `Need ${cost} Karma.` };
        leg.karma -= cost;
        leg.imprints.comprehensionBoost = (leg.imprints.comprehensionBoost || 0) + 1;
        this.saveToStorage();
        this.notify('all');
        return { ok: true, msg: 'Comprehension Imprint upgraded!' };
      }
      if (kind === 'lifespan') {
        const cost = 30 + (leg.imprints.lifespanBoost || 0) * 20;
        if (leg.karma < cost) return { ok: false, msg: `Need ${cost} Karma.` };
        leg.karma -= cost;
        leg.imprints.lifespanBoost = (leg.imprints.lifespanBoost || 0) + 1;
        this.state.maxLifespan += 15;
        this.saveToStorage();
        this.notify('all');
        return { ok: true, msg: 'Lifespan Imprint upgraded (+15y)!' };
      }
      if (kind === 'slot') {
        if (leg.extraSlot) return { ok: false, msg: '3rd Focus Slot already unlocked!' };
        if (leg.karma < 60) return { ok: false, msg: 'Need 60 Karma.' };
        leg.karma -= 60;
        leg.extraSlot = true;
        this.state.maxFocusSlots = 3;
        const unused = Object.keys(D.ROUTINES).find((r) => !this.state.focusSlots.includes(r));
        if (unused) this.state.focusSlots.push(unused);
        this.saveToStorage();
        this.notify('all');
        return { ok: true, msg: '3rd Dantian Focus Slot awakened!' };
      }
      return { ok: false, msg: 'Unknown imprint.' };
    },

    completeReincarnation(fateId) {
      const s = this.state;
      const pend = s.pendingSamsara;
      if (!pend) return;
      const chosen = pend.draft.find((f) => f.id === fateId) || pend.draft[0];
      const leg = deepClone(s.legacy);
      leg.karma = (leg.karma || 0) + pend.karmaGained;
      leg.totalLives = (leg.totalLives || 0) + 1;
      leg.techLevels = leg.techLevels || {};
      Object.values(s.techniques).forEach((t) => {
        if (t.unlocked) {
          const carried = Math.max(1, Math.floor(t.level * 0.6));
          leg.techLevels[t.id] = Math.max(leg.techLevels[t.id] || 1, carried);
        }
      });
      leg.imprints.techLevels = leg.techLevels;
      leg.pastLives = leg.pastLives || [];
      leg.pastLives.unshift({
        life: s.life,
        realm: D.REALMS[s.realmIndex].name,
        age: Math.floor(s.ageYears),
        fate: s.fate.name,
        reason: pend.reason,
        karma: pend.karmaGained
      });
      if (leg.pastLives.length > 10) leg.pastLives.length = 10;

      this.combat.active = false;
      this.combat.finished = false;
      this.state = createInitialState(leg, chosen);
      this.previewEncounter('feral_boar');
      this.saveToStorage();
      this.notify('all');
    },

    // --- Simulation Tick (10 ticks / sec) ---
    tick() {
      const s = this.state;
      if (!s || s.pendingSamsara) return;

      const dt = 0.1;

      // 1. Dantian Focus Slots always circulate
      const regenMult = (s.fate.bonuses && s.fate.bonuses.regenMult) || 1;
      s.focusSlots.forEach((rId) => {
        const routine = D.ROUTINES[rId];
        if (!routine) return;
        Object.entries(routine.regen).forEach(([resKey, perSec]) => {
          this.addRes(resKey, perSec * dt * regenMult);
        });
        if (rId === 'five_element_attunement') {
          const elKeys = ['wood', 'fire', 'earth', 'metal', 'water'];
          const lowest = elKeys.sort((a, b) => s.resources[a].max - s.resources[b].max)[0];
          this.raiseCap(lowest, 0.025);
        }
      });

      // 2. Ongoing Body Action
      let dirty = 'tick';
      if (!s.paused && s.activeAction) {
        const actDef = D.ACTIONS.find((a) => a.id === s.activeAction);
        if (actDef) {
          let blocked = false;
          for (const [resKey, rate] of Object.entries(actDef.tickDrain || {})) {
            if (s.resources[resKey].cur < rate * dt) {
              blocked = resKey;
              break;
            }
          }
          if (blocked) {
            s.paused = true;
            dirty = 'action';
            this.log(`Paused ${this.getActionPresentation(actDef).title}: out of ${D.RESOURCE_META[blocked].name}.`, 'red', 'Action paused');
          } else {
            Object.entries(actDef.tickDrain || {}).forEach(([resKey, rate]) => {
              this.addRes(resKey, -rate * dt);
            });
            s.actionProgress += (dt / actDef.duration) * 100;
            if (s.actionProgress >= 100) {
              s.actionProgress -= 100;
              dirty = 'action';
              const pres = this.getActionPresentation(actDef);
              const loc = D.LOCATIONS[s.location];
              const summary = actDef.onComplete(s, {
                loc,
                morphMult: pres.mult,
                addRes: (k, v) => this.addRes(k, v),
                raiseCap: (k, v) => this.raiseCap(k, v),
                addEssence: (v) => this.addEssence(v),
                gainSkill: (k, v) => this.gainSkill(k, v),
                trainTechnique: (id, v) => this.trainTechnique(id, v),
                unlockTechnique: (id) => this.unlockTechnique(id),
                unlockKnowledge: (id) => this.unlockKnowledge(id),
                log: (t, tone, n) => this.log(t, tone, n),
                pause: () => {
                  s.paused = true;
                }
              });
              s.stats.actionsDone += 1;
              if (s.stats.actionsDone % 5 === 0 && summary) {
                this.log(`${pres.title}: ${summary}`, '', loc.name);
              }
            }
          }
        }
      }

      // 3. Time & Lifespan progression
      s.dayTicks += 1;
      s.ageYears += 1 / 900; // 90 seconds per game year
      if (s.ageYears >= s.maxLifespan) {
        this.triggerSamsara('Lifespan Exhausted');
      }

      // 4. Combat turn loop
      if (this.combat.active && !this.combat.finished) {
        const threshold = this.combat.speed === 2 ? 4 : 8;
        this.combat.turnTickAcc += 1;
        if (this.combat.turnTickAcc >= threshold) {
          this.combat.turnTickAcc = 0;
          this.stepCombatTurn();
        }
      }

      // 5. Auto-save every 5s
      if (Date.now() - this.lastSaveTs > 5000) {
        this.saveToStorage();
      }

      this.notify(dirty);
    },

    startLoop() {
      if (this._timer) clearInterval(this._timer);
      this._timer = setInterval(() => this.tick(), 100);
    },

    saveToStorage() {
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(this.state));
        this.lastSaveTs = Date.now();
      } catch (e) {
        // ignore storage quota error
      }
    },

    loadFromStorage() {
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (!raw) return false;
        const parsed = JSON.parse(raw);
        if (!parsed || !parsed.resources || !parsed.skills) return false;
        this.state = parsed;
        this.previewEncounter('feral_boar');
        return true;
      } catch (e) {
        return false;
      }
    },

    exportSave() {
      return JSON.stringify(this.state, null, 2);
    },

    importSave(jsonStr) {
      try {
        const parsed = JSON.parse(jsonStr);
        if (!parsed || !parsed.resources || !parsed.skills || !parsed.location) {
          return { ok: false, msg: 'Invalid Endless Paths save JSON.' };
        }
        this.state = parsed;
        this.combat.active = false;
        this.combat.finished = false;
        this.previewEncounter('feral_boar');
        this.saveToStorage();
        this.notify('all');
        return { ok: true, msg: 'Save imported successfully!' };
      } catch (e) {
        return { ok: false, msg: 'Could not parse JSON save data.' };
      }
    },

    hardReset() {
      localStorage.removeItem(SAVE_KEY);
      this.combat.active = false;
      this.combat.finished = false;
      this.state = createInitialState();
      this.previewEncounter('feral_boar');
      this.saveToStorage();
      this.notify('all');
    }
  };

  global.EP_ENGINE = Engine;
})(window);
