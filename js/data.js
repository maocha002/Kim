(function (global) {
  'use strict';

  const REALMS = [
    { id: 'mortal', name: 'Mortal Body', essenceReq: 100, lifespanBonus: 0, powerMult: 1.0 },
    { id: 'qi_1', name: 'Qi Condensation I', essenceReq: 220, lifespanBonus: 12, powerMult: 1.35 },
    { id: 'qi_2', name: 'Qi Condensation II', essenceReq: 420, lifespanBonus: 18, powerMult: 1.75 },
    { id: 'qi_3', name: 'Qi Condensation III', essenceReq: 720, lifespanBonus: 25, powerMult: 2.25 },
    { id: 'foundation', name: 'Foundation Establishment', essenceReq: 1400, lifespanBonus: 45, powerMult: 3.1 },
    { id: 'foundation_peak', name: 'Foundation Peak', essenceReq: 2600, lifespanBonus: 65, powerMult: 4.2 }
  ];

  const WORLDS = {
    azurewood_realm: {
      id: 'azurewood_realm',
      tier: 1,
      name: 'Azurewood Pocket Realm',
      subtitle: 'Sealed Mortal Pocket Realm',
      desc: 'An isolated pocket realm ringed by grey spatial mist. Thin spiritual veins sustain ancient groves, broken shrines, and a sealed sword tomb.',
      locations: ['azurewood_outskirts', 'whispering_stream', 'old_shrine', 'sealed_sword_tomb']
    },
    mortal_continent: {
      id: 'mortal_continent',
      tier: 2,
      name: 'Mortal Continent',
      subtitle: 'Eastern Verdant Plains',
      desc: 'Beyond the shattered pocket barrier lies a vast continent of sects, spirit veins, and wandering cultivators.',
      locations: ['verdant_market', 'crimson_forge', 'star_ridge']
    }
  };

  const LOCATIONS = {
    azurewood_outskirts: {
      id: 'azurewood_outskirts',
      tier: 'azurewood_realm',
      name: 'Azurewood Outskirts',
      category: 'open',
      tag: 'Safe Haven',
      env: '☾ Calm mist · Thin Qi',
      qiDensity: 1.0,
      desc: 'Tall azure-bark pines shelter a quiet clearing. Ideal for woodcutting, gathering wild herbs, and steadying your breath.',
      facilities: ['Campfire Hearth'],
      encounters: ['feral_boar']
    },
    whispering_stream: {
      id: 'whispering_stream',
      tier: 'azurewood_realm',
      name: 'Whispering Stream',
      category: 'open',
      tag: 'Water & Iron',
      env: '≋ Flowing spirit spring · Cool Qi',
      qiDensity: 1.15,
      desc: 'Cold spiritual water glides over dark iron pebbles. Water energy recovers swiftly here, and timid spirit beasts drink at dusk.',
      facilities: ['Spirit Spring Basin'],
      encounters: ['feral_boar', 'stream_serpent']
    },
    old_shrine: {
      id: 'old_shrine',
      tier: 'azurewood_realm',
      name: 'Old Shrine',
      category: 'open',
      tag: 'Array & Lore',
      env: '◈ Faint rune hum · Dense Qi',
      qiDensity: 1.25,
      desc: 'A moss-covered stone shrine etched with damaged spatial formations. Scholars of arrays may uncover a quiet path beyond this realm.',
      facilities: ['Damaged Altar', 'Spatial Array Pedestal'],
      encounters: ['stream_serpent', 'shrine_sentinel']
    },
    sealed_sword_tomb: {
      id: 'sealed_sword_tomb',
      tier: 'azurewood_realm',
      name: 'Sealed Sword Tomb',
      category: 'special',
      tag: 'Hazard · Sword Intent',
      env: '⚔ Sharp sword wind · Piercing Qi',
      qiDensity: 1.35,
      desc: 'Hundreds of rusted blades jut from cracked basalt beneath a shimmering sky-seal. Only strong bodies or sharp sword sense endure here.',
      facilities: ['Ancient Sword Stele', 'Sky-Seal Barrier'],
      encounters: ['tomb_wraith', 'barrier_guardian']
    },
    verdant_market: {
      id: 'verdant_market',
      tier: 'mortal_continent',
      name: 'Verdant Market Town',
      category: 'open',
      tag: 'Tier 2 Haven',
      env: '✦ Bustling spirit lamps · Rich Qi',
      qiDensity: 1.8,
      desc: 'A frontier mortal-cultivator crossroads on the Mortal Continent. Ambient Qi is nearly twice as rich as the Azurewood Pocket Realm.',
      facilities: ['Spirit Exchange Pavilion', 'Herb Apothecary'],
      encounters: ['continent_bandits']
    },
    crimson_forge: {
      id: 'crimson_forge',
      tier: 'mortal_continent',
      name: 'Crimson Forge Valley',
      category: 'open',
      tag: 'Tier 2 Fire & Metal',
      env: '🜂 Geothermal vents · Fierce Qi',
      qiDensity: 2.0,
      desc: 'Molten earth veins heat ancient iron cliffs. Ideal for tempering Force, Metal, and Fire reserves.',
      facilities: ['Earthfire Kiln'],
      encounters: ['continent_bandits']
    },
    star_ridge: {
      id: 'star_ridge',
      tier: 'mortal_continent',
      name: 'Shattered Star Ridge',
      category: 'special',
      tag: 'Tier 2 Frontier',
      env: '✶ Astral winds · Vast Qi',
      qiDensity: 2.25,
      desc: 'High crags touched by starlight from the distant Star Systems (Tier 3 teaser). Foundation cultivators gaze upward here.',
      facilities: ['Astral Compass Monolith'],
      encounters: ['continent_bandits']
    }
  };

  const RESOURCE_META = {
    health: { name: 'Health', group: 'Vitality', cls: 'health', desc: 'Used to survive combat damage and tribulations. At zero, Samsara claims the run.' },
    stamina: { name: 'Stamina', group: 'Vitality', cls: 'stamina', desc: 'Consumed by physical labor, woodcutting, and body tempering. Sustained by Breathing Circulation.' },
    focus: { name: 'Focus', group: 'Mental', cls: 'focus', desc: 'Consumed by research, rune deciphering, and sword comprehension. Sustained by Meridian Recovery.' },
    spirit: { name: 'Spirit', group: 'Energy', cls: 'spirit', desc: 'Spiritual Qi used by techniques, talismans, and realm breakthroughs.' },
    force: { name: 'Force', group: 'Energy', cls: 'force', desc: 'Internal martial power used by physical combat techniques and void-shattering strikes.' },
    wood: { name: 'Wood', group: 'Elemental energy', cls: 'wood', desc: 'Elemental vitality reserve. Supports Azure Leaf Palm and herbal vitality.' },
    fire: { name: 'Fire', group: 'Elemental energy', cls: 'fire', desc: 'Elemental flame reserve. Fuels Ember Lotus Seal and Martial Heart Pulse.' },
    earth: { name: 'Earth', group: 'Elemental energy', cls: 'earth', desc: 'Elemental stability reserve. Required for array anchoring and defensive arts.' },
    metal: { name: 'Metal', group: 'Elemental energy', cls: 'metal', desc: 'Sharp elemental reserve. Essential for sword intent and void-cleaving strikes.' },
    water: { name: 'Water', group: 'Elemental energy', cls: 'water', desc: 'Flowing elemental reserve. Fuels Flowing Mist Sword and spatial array stabilization.' }
  };

  const MATERIAL_META = {
    wild_herbs: { name: 'Wild herbs', desc: 'Medicinal spirit-touched herbs gathered in forests and streams. Used to brew recovery or craft talismans.' },
    firewood: { name: 'Azure firewood', desc: 'Dense timber felled in Azurewood. Useful for camp upkeep and trade.' },
    pure_water: { name: 'Spirit water', desc: 'Cool water drawn from spiritual springs. Refreshes Stamina and Water reserves.' },
    iron_scrap: { name: 'River iron', desc: 'Heavy metallic ore from stream beds. Used to repair puppets, arrays, and forge blades.' },
    spirit_fragments: { name: 'Spirit fragments', desc: 'Condensed shards of ambient Qi dropped by beasts or found in ruins.' },
    sword_shards: { name: 'Sword intent shards', desc: 'Crystallized martial comprehension extracted from the Sealed Sword Tomb.' },
    healing_talisman: { name: 'Healing talisman', desc: 'Consumable charm restoring +55 Health and +25 Stamina immediately.' }
  };

  const ROUTINES = {
    breathing_circulation: {
      id: 'breathing_circulation',
      name: 'Breathing Circulation',
      tag: 'Vitality & Body',
      desc: 'Steadies lung and blood qi: +1.6 Stamina/s, +0.5 Health/s, and passive Physique XP during physical labor.',
      regen: { stamina: 1.6, health: 0.5 },
      bonus: 'Physique gain +25% on physical actions'
    },
    meridian_recovery: {
      id: 'meridian_recovery',
      name: 'Meridian Recovery',
      tag: 'Mental & Spirit',
      desc: 'Guides cool Qi through upper meridians: +1.4 Focus/s, +1.8 Spirit/s, and +25% Comprehension XP.',
      regen: { focus: 1.4, spirit: 1.8 },
      bonus: 'Comprehension & Research +25%'
    },
    five_element_attunement: {
      id: 'five_element_attunement',
      name: 'Five-Element Attunement',
      tag: 'Elemental Reserves',
      desc: 'Draws balanced elemental Qi: +0.9/s to Wood, Fire, Earth, Metal, and Water, slowly widening elemental caps.',
      regen: { wood: 0.9, fire: 0.9, earth: 0.9, metal: 0.9, water: 0.9 },
      bonus: 'Gradually expands Elemental caps'
    },
    martial_heart_pulse: {
      id: 'martial_heart_pulse',
      name: 'Martial Heart Pulse',
      tag: 'Force & Technique',
      desc: 'Tempers the dantian core for battle: +1.2 Force/s, +0.6 Fire/s, +0.6 Metal/s, and +25% Technique usage XP.',
      regen: { force: 1.2, fire: 0.6, metal: 0.6 },
      bonus: 'Technique XP +25%, +10% Combat ATK'
    }
  };

  const SKILLS_META = {
    physique: { name: 'Physique', desc: 'Physical strength and endurance. Raises Max Health and Max Stamina.' },
    spiritSense: { name: 'Spirit Sense', desc: 'Spiritual acuity. Raises Max Spirit and essence absorption.' },
    comprehension: { name: 'Comprehension', desc: 'Insight speed. Raises Max Focus and technique/rune mastery speed.' },
    woodcutting: { name: 'Woodcutting', desc: 'Proficiency in felling spiritual timber. Increases Physique & Stamina cap.' },
    herbalism: { name: 'Herbalism', desc: 'Skill in identifying and harvesting potent herbs.' },
    martial: { name: 'Martial Arts', desc: 'Combat form mastery. Raises Max Force and melee damage.' },
    arrayLore: { name: 'Array Lore', desc: 'Understanding of runes, talismans, and spatial barriers.' },
    swordArt: { name: 'Sword Intent', desc: 'Sharpness of will. Unlocks high-tier sword arts and Void Shattering.' }
  };

  const ACTIONS = [
    {
      id: 'meditation',
      group: 'cultivation',
      baseTitle: 'Meditation',
      baseHint: 'Gathering ambient spiritual energy',
      duration: 3.0,
      tickDrain: {},
      visible: () => true,
      morph: (s) => {
        if ((s.skills.spiritSense.level || 1) >= 3 || s.flags.shrineInspected) {
          return {
            title: 'Deep Spirit Circulation',
            hint: 'Refining dense Qi into realm essence',
            mult: 1.35
          };
        }
        return null;
      },
      onComplete: (s, ctx) => {
        const q = ctx.loc.qiDensity * (ctx.morphMult || 1);
        const spiritGain = Math.round(6 * q);
        const essGain = Math.round(7 * q * (1 + s.skills.spiritSense.level * 0.08));
        ctx.addRes('spirit', spiritGain);
        ctx.addRes('focus', 3);
        ctx.addEssence(essGain);
        ctx.gainSkill('spiritSense', 10 * q);
        ctx.raiseCap('spirit', 0.35 * q);
        return `+${spiritGain} Spirit, +${essGain} Essence`;
      }
    },
    {
      id: 'sense_qi',
      group: 'cultivation',
      baseTitle: 'Sense Ambient Qi',
      baseHint: 'Probing local veins and hidden anomalies',
      duration: 3.5,
      tickDrain: { focus: 1.2 },
      visible: () => true,
      morph: (s) => {
        if (s.location === 'sealed_sword_tomb' && !s.flags.sensedSwordIntent) {
          return { title: 'Attune to Tomb Sword Wind', hint: 'Seeking the source of lingering sword intent' };
        }
        if (s.location === 'old_shrine' && !s.flags.riftDiscovered) {
          return { title: 'Trace Shrine Spatial Pulse', hint: 'Sensing hairline cracks in the realm barrier' };
        }
        return null;
      },
      onComplete: (s, ctx) => {
        ctx.gainSkill('spiritSense', 12);
        ctx.addEssence(5 * ctx.loc.qiDensity);
        ctx.raiseCap('focus', 0.25);
        if (s.location === 'sealed_sword_tomb' && !s.flags.sensedSwordIntent) {
          s.flags.sensedSwordIntent = true;
          ctx.unlockKnowledge('sword_tomb_clue');
          ctx.log('Piercing sword intent resonates in your mind! Comprehend Sword Stele unlocked.', 'gold');
          return 'Discovered Sword Tomb resonance!';
        }
        if (s.location === 'old_shrine' && !s.flags.shrineInspected) {
          s.flags.shrineInspected = true;
          ctx.unlockKnowledge('shrine_array_clue');
          ctx.log('You sense faint spatial runes beneath the Old Shrine moss.', 'gold');
          return 'Found hidden shrine runes!';
        }
        ctx.addRes('wood', 2);
        ctx.addRes('water', 2);
        return '+12 Spirit Sense XP, elemental traces';
      }
    },
    {
      id: 'refine_spirit',
      group: 'cultivation',
      baseTitle: 'Refine Spirit Fragments',
      baseHint: 'Converting shards into pure cultivation essence',
      duration: 4.0,
      tickDrain: { focus: 1.5 },
      visible: (s) => s.realmIndex >= 1 || s.materials.spirit_fragments > 0,
      onComplete: (s, ctx) => {
        if (s.materials.spirit_fragments < 1) {
          ctx.pause('Out of Spirit fragments.');
          return 'Need 1 Spirit fragment';
        }
        s.materials.spirit_fragments -= 1;
        const ess = 28 * ctx.loc.qiDensity;
        ctx.addEssence(ess);
        ['wood', 'fire', 'earth', 'metal', 'water'].forEach((k) => ctx.addRes(k, 8));
        ctx.gainSkill('spiritSense', 16);
        return `Consumed 1 fragment -> +${Math.round(ess)} Essence & Elements`;
      }
    },
    {
      id: 'woodcutting',
      group: 'gathering',
      baseTitle: 'Chop Azurewood',
      baseHint: 'Builds Physique, Woodcutting & Max Stamina',
      duration: 3.2,
      tickDrain: { stamina: 3.4 },
      visible: (s) => s.location === 'azurewood_outskirts' || s.location === 'verdant_market',
      morph: (s) => {
        if (s.skills.woodcutting.level >= 3) {
          return {
            title: 'Fell Spirit Timber',
            hint: 'High-resistance trunks forge Physique & Stamina cap',
            mult: 1.5
          };
        }
        return null;
      },
      onComplete: (s, ctx) => {
        const m = ctx.morphMult || 1;
        const woodMat = m > 1 ? 2 : 1;
        s.materials.firewood += woodMat;
        ctx.addRes('wood', Math.round(5 * m));
        ctx.gainSkill('woodcutting', 14 * m);
        ctx.gainSkill('physique', 10 * m);
        ctx.raiseCap('stamina', 0.6 * m);
        ctx.raiseCap('wood', 0.35 * m);
        if (m > 1 && Math.random() < 0.25) {
          s.materials.spirit_fragments += 1;
          return `+${woodMat} Firewood, +1 Spirit fragment, Physique & Stamina+`;
        }
        return `+${woodMat} Firewood, +Wood, +Stamina Cap`;
      }
    },
    {
      id: 'gather_herbs',
      group: 'gathering',
      baseTitle: 'Gather Wild Herbs',
      baseHint: 'Harvests herbs & trains Herbalism',
      duration: 3.0,
      tickDrain: { stamina: 2.2 },
      visible: (s) => ['azurewood_outskirts', 'whispering_stream', 'verdant_market'].includes(s.location),
      onComplete: (s, ctx) => {
        const bonus = s.skills.herbalism.level >= 3 ? 2 : 1;
        s.materials.wild_herbs += bonus;
        ctx.addRes('wood', 4);
        ctx.gainSkill('herbalism', 14);
        ctx.gainSkill('comprehension', 4);
        return `+${bonus} Wild herbs, +Herbalism XP`;
      }
    },
    {
      id: 'collect_water',
      group: 'gathering',
      baseTitle: 'Draw Spirit Water',
      baseHint: 'Replenishes Water reserve & Spirit water',
      duration: 2.8,
      tickDrain: { stamina: 1.8 },
      visible: (s) => s.location === 'whispering_stream',
      onComplete: (s, ctx) => {
        s.materials.pure_water += 1;
        ctx.addRes('water', 14);
        ctx.addRes('spirit', 4);
        ctx.raiseCap('water', 0.5);
        ctx.gainSkill('physique', 5);
        return '+1 Spirit water, +14 Water, +Water Cap';
      }
    },
    {
      id: 'pan_iron',
      group: 'gathering',
      baseTitle: 'Extract River Iron',
      baseHint: 'Sifts heavy ore; builds Metal & Physique',
      duration: 3.8,
      tickDrain: { stamina: 3.8 },
      visible: (s) =>
        (s.location === 'whispering_stream' && (s.flags.streamInspected || s.skills.woodcutting.level >= 2)) ||
        s.location === 'crimson_forge',
      onComplete: (s, ctx) => {
        const amt = s.location === 'crimson_forge' ? 2 : 1;
        s.materials.iron_scrap += amt;
        ctx.addRes('metal', 9);
        ctx.addRes('earth', 4);
        ctx.gainSkill('physique', 11);
        ctx.raiseCap('metal', 0.55);
        return `+${amt} River iron, +9 Metal, +Metal Cap`;
      }
    },
    {
      id: 'body_training',
      group: 'physical',
      baseTitle: 'Body Tempering',
      baseHint: 'Forges Physique, Max Health & Force',
      duration: 3.4,
      tickDrain: { stamina: 4.0 },
      visible: () => true,
      morph: (s) => {
        if (s.skills.physique.level >= 5) {
          return { title: 'Iron-Bone Forging', hint: 'Deep marrow tempering; high Health & Force cap gain', mult: 1.45 };
        }
        return null;
      },
      onComplete: (s, ctx) => {
        const m = ctx.morphMult || 1;
        ctx.gainSkill('physique', 16 * m);
        ctx.addRes('force', Math.round(5 * m));
        ctx.raiseCap('health', 1.2 * m);
        ctx.raiseCap('force', 0.45 * m);
        return `+Physique XP, +Force, +Max Health`;
      }
    },
    {
      id: 'martial_practice',
      group: 'physical',
      baseTitle: 'Martial & Skill Drills',
      baseHint: 'Trains equipped technique through repetition',
      duration: 3.2,
      tickDrain: { stamina: 3.0, force: 1.2 },
      visible: () => true,
      morph: (s) => {
        const tech = s.techniques[s.equippedTech];
        if (tech) {
          const def = DATA_TECH_LOOKUP(tech.id);
          return { title: `Drill: ${def.name}`, hint: 'Raises technique tier & reduces Qi cost' };
        }
        return null;
      },
      onComplete: (s, ctx) => {
        const tombBonus = s.location === 'sealed_sword_tomb' ? 1.4 : 1.0;
        ctx.gainSkill('martial', 14 * tombBonus);
        ctx.raiseCap('force', 0.5 * tombBonus);
        const res = ctx.trainTechnique(s.equippedTech, 18 * tombBonus);
        if (s.skills.martial.level >= 2 && !s.techniques.flowing_mist_slash.unlocked) {
          ctx.unlockTechnique('flowing_mist_slash');
        }
        return res || `+Martial XP, +Force Cap`;
      }
    },
    {
      id: 'research_runes',
      group: 'research',
      baseTitle: 'Decipher Shrine Runes',
      baseHint: 'Studies ancient array carvings at Old Shrine',
      duration: 3.8,
      tickDrain: { focus: 3.2, spirit: 1.5 },
      visible: (s) => s.location === 'old_shrine' || s.location === 'star_ridge',
      morph: (s) => {
        if (s.flags.riftDiscovered) {
          return { title: 'Stabilize Spatial Rift', hint: 'Aligns array nodes toward Tier 2 Mortal Continent', mult: 1.3 };
        }
        return null;
      },
      onComplete: (s, ctx) => {
        const m = ctx.morphMult || 1;
        ctx.gainSkill('arrayLore', 16 * m);
        ctx.gainSkill('comprehension', 12 * m);
        ctx.raiseCap('focus', 0.65 * m);
        if (s.skills.arrayLore.level >= 2 && !s.techniques.ember_lotus_art.unlocked) {
          ctx.unlockTechnique('ember_lotus_art');
        }
        if (!s.flags.riftDiscovered && s.skills.arrayLore.level >= 2) {
          s.flags.riftDiscovered = true;
          ctx.unlockKnowledge('spatial_rift_blueprint');
          ctx.log('You decoded the Old Shrine! The Spatial Rift Ascension path is now revealed in World.', 'gold');
          return 'Revealed Spatial Rift Array path!';
        }
        return `+Array Lore XP, +Max Focus`;
      }
    },
    {
      id: 'comprehend_sword',
      group: 'research',
      baseTitle: 'Comprehend Sword Stele',
      baseHint: 'Absorbs ancient blade intent; boosts Sword Art',
      duration: 4.0,
      tickDrain: { focus: 3.5, spirit: 2.0 },
      visible: (s) => s.location === 'sealed_sword_tomb' && (s.flags.sensedSwordIntent || s.skills.physique.level >= 4),
      onComplete: (s, ctx) => {
        ctx.gainSkill('swordArt', 18);
        ctx.gainSkill('comprehension', 10);
        ctx.addRes('metal', 8);
        ctx.raiseCap('spirit', 0.5);
        if (Math.random() < 0.45) {
          s.materials.sword_shards += 1;
        }
        if (s.skills.swordArt.level >= 3 && !s.techniques.void_cleaving_intent.unlocked) {
          ctx.unlockTechnique('void_cleaving_intent');
          ctx.unlockKnowledge('void_shatter_way');
        }
        return `+Sword Intent XP, +Metal, Stele insight`;
      }
    },
    {
      id: 'scribe_talisman',
      group: 'special',
      baseTitle: 'Scribe Healing Talisman',
      baseHint: 'Turns 2 Wild herbs + Spirit into a Healing Talisman',
      duration: 4.2,
      tickDrain: { focus: 2.0, spirit: 2.2 },
      visible: (s) => s.skills.arrayLore.level >= 2 || s.flags.shrineInspected,
      onComplete: (s, ctx) => {
        if (s.materials.wild_herbs < 2) {
          ctx.pause('Need 2 Wild herbs to scribe talismans.');
          return 'Need 2 Wild herbs';
        }
        s.materials.wild_herbs -= 2;
        s.materials.healing_talisman += 1;
        ctx.gainSkill('arrayLore', 12);
        return '+1 Healing talisman crafted';
      }
    }
  ];

  const TECHNIQUES = {
    azure_leaf_palm: {
      id: 'azure_leaf_palm',
      name: 'Azure Leaf Palm',
      element: 'Wood / Force',
      role: 'Melee · Frontline First',
      targetRule: 'front_first',
      baseCost: { force: 12, wood: 8 },
      basePower: 22,
      desc: 'Channel azure vitality into a heavy palm strike. Usage lowers Force/Wood cost and adds self Shield (SHD).',
      effectText: 'Deals Force+Wood dmg to frontline; applies SHD (1+) at Lv.2+.'
    },
    flowing_mist_slash: {
      id: 'flowing_mist_slash',
      name: 'Flowing Mist Sword',
      element: 'Water / Spirit',
      role: 'Ranged · Piercing Sword Qi',
      targetRule: 'any',
      baseCost: { spirit: 15, water: 10 },
      basePower: 26,
      desc: 'Projects a crescent wave of spring sword Qi capable of striking backline foes. Applies Bleed (BLD) and Sword Intent (SWD+).',
      effectText: 'Pierces to any row; applies BLD to target & SWD+ to self.'
    },
    ember_lotus_art: {
      id: 'ember_lotus_art',
      name: 'Ember Lotus Seal',
      element: 'Fire / Spirit',
      role: 'Ranged · Cleave & Mend',
      targetRule: 'all_front',
      baseCost: { spirit: 18, fire: 12 },
      basePower: 20,
      desc: 'Blooms an array lotus across enemy frontliners, inflicting Burn (BRN) while circulating warm Regeneration (REG) to allies.',
      effectText: 'Hits enemy frontline + BRN; grants REG to lowest-HP ally.'
    },
    void_cleaving_intent: {
      id: 'void_cleaving_intent',
      name: 'Void-Cleaving Intent',
      element: 'Metal / Force / Spirit',
      role: 'Burst · Barrier Breaker',
      targetRule: 'front_first',
      baseCost: { force: 16, metal: 14, spirit: 14 },
      basePower: 42,
      desc: 'Ancient Sword Tomb legacy strike. Scales heavily with Sword Intent and can Stun (STN) targets.',
      effectText: 'Heavy burst + 45% STN chance; consumes SWD+ for bonus damage.'
    }
  };

  function DATA_TECH_LOOKUP(id) {
    return TECHNIQUES[id] || TECHNIQUES.azure_leaf_palm;
  }

  const BARRIER_PATHS = [
    {
      id: 'void_shatter',
      name: 'Path of Void Shattering',
      location: 'sealed_sword_tomb',
      locationName: 'Sealed Sword Tomb',
      style: 'Brute-Force Martial Ascension',
      desc: 'Overwhelm the pocket realm sky-seal through sheer martial physique, sword intent, and defeating its ancient guardian.',
      checks: (s) => [
        { label: 'At Sealed Sword Tomb', ok: s.location === 'sealed_sword_tomb' },
        { label: 'Realm: Qi Condensation III+', ok: s.realmIndex >= 3 },
        { label: 'Physique Lv.4+ & Sword Intent Lv.3+', ok: s.skills.physique.level >= 4 && s.skills.swordArt.level >= 3 },
        { label: 'Defeat Tomb Void-Blade Guardian', ok: !!s.flags.guardianDefeated },
        { label: '60 Force, 50 Metal, 80 Spirit', ok: s.resources.force.cur >= 60 && s.resources.metal.cur >= 50 && s.resources.spirit.cur >= 80 }
      ],
      execute: (s) => {
        s.resources.force.cur -= 60;
        s.resources.metal.cur -= 50;
        s.resources.spirit.cur -= 80;
      }
    },
    {
      id: 'spatial_rift',
      name: 'Path of the Spatial Rift Array',
      location: 'old_shrine',
      locationName: 'Old Shrine',
      style: 'Exploration & Array Mastery',
      desc: 'Restore the forgotten Old Shrine formation and slip across a stabilized spatial fold—no guardian battle required.',
      checks: (s) => [
        { label: 'At Old Shrine', ok: s.location === 'old_shrine' },
        { label: 'Rift Blueprint discovered', ok: !!s.flags.riftDiscovered },
        { label: 'Array Lore Lv.3+ & Max Focus 105+', ok: s.skills.arrayLore.level >= 3 && s.resources.focus.max >= 105 },
        { label: '4 Spirit fragments & 5 River iron', ok: s.materials.spirit_fragments >= 4 && s.materials.iron_scrap >= 5 },
        { label: '80 Spirit, 50 Water, 50 Earth', ok: s.resources.spirit.cur >= 80 && s.resources.water.cur >= 50 && s.resources.earth.cur >= 50 }
      ],
      execute: (s) => {
        s.materials.spirit_fragments -= 4;
        s.materials.iron_scrap -= 5;
        s.resources.spirit.cur -= 80;
        s.resources.water.cur -= 50;
        s.resources.earth.cur -= 50;
      }
    }
  ];

  const COMPANIONS = {
    azure_puppet: {
      id: 'azure_puppet',
      name: 'Azurewood Puppet',
      type: 'War Construct',
      defaultRow: 'front',
      unlockText: 'Assemble at Old Shrine (4 River iron + 2 Spirit fragments)',
      cost: { iron_scrap: 4, spirit_fragments: 2 },
      hp: 150,
      energy: 60,
      atk: 16,
      def: 11,
      spd: 9,
      skillName: 'Ironbark Guard',
      skillDesc: 'Frontline strike + gains 2 SHD stacks.',
      auraName: 'Bulwark Frame',
      auraDesc: '+15% Team DEF & +1 SHD at battle start',
      aura: { teamDefPct: 0.15, startShield: 1 }
    },
    mist_fox: {
      id: 'mist_fox',
      name: 'Whispering Mist Fox',
      type: 'Spirit Beast',
      defaultRow: 'back',
      unlockText: 'Befriend at Whispering Stream (4 Wild herbs + 3 Spirit water)',
      cost: { wild_herbs: 4, pure_water: 3 },
      hp: 95,
      energy: 90,
      atk: 14,
      def: 5,
      spd: 14,
      skillName: 'Spirit Dew Mist',
      skillDesc: 'Heals lowest ally & applies REG (2).',
      auraName: 'Spring Vitality',
      auraDesc: '+10% Team Max HP & +20% Healing',
      aura: { teamHpPct: 0.10, healMult: 0.20 }
    },
    sword_wisp: {
      id: 'sword_wisp',
      name: 'Tomb Sword Wisp',
      type: 'Sword Spirit',
      defaultRow: 'back',
      unlockText: 'Bind at Sealed Sword Tomb (3 Sword shards + 2 Spirit fragments)',
      cost: { sword_shards: 3, spirit_fragments: 2 },
      hp: 85,
      energy: 100,
      atk: 23,
      def: 4,
      spd: 15,
      skillName: 'Phantom Edge',
      skillDesc: 'Ranged sword pierce (ignores frontline) + applies BLD.',
      auraName: 'Keen Resonance',
      auraDesc: '+14% Team ATK & +1 starting SWD+',
      aura: { teamAtkPct: 0.14, startSwd: 1 }
    }
  };

  const ENCOUNTERS = {
    feral_boar: {
      id: 'feral_boar',
      name: 'Ironhide Boar Pack',
      location: 'azurewood_outskirts',
      tier: 1,
      recPower: 45,
      rewards: { essence: 18, materials: { wild_herbs: 1, spirit_fragments: 1 } },
      enemies: [
        { name: 'Ironhide Boar', row: 'front', hp: 78, energy: 40, atk: 12, def: 4, spd: 8, skill: 'Tusk Charge', skillType: 'melee', status: { id: 'BLD', stacks: 1 }, aura: '+5% Enemy ATK' },
        { name: 'Thorn Vine', row: 'back', hp: 46, energy: 50, atk: 9, def: 2, spd: 10, skill: 'Venom Thorn', skillType: 'ranged', status: { id: 'PSN', stacks: 1 }, aura: 'Thorny Roots' }
      ]
    },
    stream_serpent: {
      id: 'stream_serpent',
      name: 'Mist Serpent Brood',
      location: 'whispering_stream',
      tier: 1,
      recPower: 80,
      rewards: { essence: 30, materials: { pure_water: 2, spirit_fragments: 1 } },
      enemies: [
        { name: 'Spirit Toad', row: 'front', hp: 92, energy: 50, atk: 13, def: 6, spd: 9, skill: 'Mud Guard', skillType: 'melee_shd', status: { id: 'SHD', stacks: 1 }, aura: '+8% Enemy DEF' },
        { name: 'Mist Serpent', row: 'back', hp: 72, energy: 70, atk: 17, def: 3, spd: 13, skill: 'Cold Venom Spit', skillType: 'ranged', status: { id: 'PSN', stacks: 2 }, aura: 'Mist Veil' }
      ]
    },
    shrine_sentinel: {
      id: 'shrine_sentinel',
      name: 'Runed Shrine Sentinels',
      location: 'old_shrine',
      tier: 1,
      recPower: 120,
      rewards: { essence: 48, materials: { iron_scrap: 2, spirit_fragments: 2 } },
      enemies: [
        { name: 'Stone Guardian', row: 'front', hp: 135, energy: 60, atk: 16, def: 9, spd: 7, skill: 'Altar Smash', skillType: 'melee', status: { id: 'STN', stacks: 1 }, aura: '+12% Enemy DEF' },
        { name: 'Hex Lantern Fox', row: 'back', hp: 82, energy: 80, atk: 19, def: 4, spd: 13, skill: 'Seal Curse', skillType: 'ranged_sil', status: { id: 'SIL', stacks: 1 }, aura: 'Runic Hex' }
      ]
    },
    tomb_wraith: {
      id: 'tomb_wraith',
      name: 'Sword Tomb Remnants',
      location: 'sealed_sword_tomb',
      tier: 1,
      recPower: 165,
      rewards: { essence: 65, materials: { sword_shards: 2, spirit_fragments: 2 } },
      enemies: [
        { name: 'Rust Blade Puppet', row: 'front', hp: 145, energy: 60, atk: 20, def: 8, spd: 10, skill: 'Cleaving Edge', skillType: 'melee', status: { id: 'BLD', stacks: 2 }, aura: '+10% Enemy ATK' },
        { name: 'Tomb Wraith', row: 'back', hp: 105, energy: 90, atk: 24, def: 5, spd: 14, skill: 'Soul Sever', skillType: 'ranged', status: { id: 'BRN', stacks: 1 }, aura: 'Chilling Intent' }
      ]
    },
    barrier_guardian: {
      id: 'barrier_guardian',
      name: 'BOSS: Tomb Void-Blade Guardian',
      location: 'sealed_sword_tomb',
      tier: 1,
      isBoss: true,
      recPower: 235,
      rewards: { essence: 140, materials: { sword_shards: 4, spirit_fragments: 4 }, flag: 'guardianDefeated' },
      enemies: [
        { name: 'Void-Blade Guardian', row: 'front', hp: 260, energy: 100, atk: 28, def: 12, spd: 12, skill: 'Sky-Seal Cleave', skillType: 'melee', status: { id: 'BLD', stacks: 2 }, aura: 'Barrier Sovereign (+15% ATK/DEF)' },
        { name: 'Seal Blade Echo', row: 'back', hp: 120, energy: 90, atk: 21, def: 6, spd: 14, skill: 'Silence Array', skillType: 'ranged_sil', status: { id: 'SIL', stacks: 1 }, aura: 'Suppression Field' }
      ]
    },
    continent_bandits: {
      id: 'continent_bandits',
      name: 'Verdant Rogue Cultivators',
      location: 'verdant_market',
      tier: 2,
      recPower: 310,
      rewards: { essence: 180, materials: { spirit_fragments: 4, iron_scrap: 3 } },
      enemies: [
        { name: 'Rogue Body-Refiner', row: 'front', hp: 280, energy: 80, atk: 32, def: 14, spd: 12, skill: 'Crimson Fist', skillType: 'melee', status: { id: 'BRN', stacks: 2 }, aura: '+12% Enemy ATK' },
        { name: 'Talisman Marksman', row: 'back', hp: 175, energy: 100, atk: 29, def: 7, spd: 15, skill: 'Piercing Bolt', skillType: 'ranged', status: { id: 'BLD', stacks: 2 }, aura: 'Bandit Volley' }
      ]
    }
  };

  const FATES = [
    {
      id: 'azure_root',
      name: 'Azure Wood Spirit Root',
      rarity: 'Common',
      desc: 'Naturally attuned to forests and vitality. Starts with +25 Max Health & +20 Max Wood.',
      bonuses: { maxHealth: 25, maxWood: 20, woodcuttingMult: 1.25 }
    },
    {
      id: 'sword_bone',
      name: 'Innate Sword Bone',
      rarity: 'Rare',
      desc: 'Your meridians hum with sharp metal Qi. Starts with +15 Max Force, +20 Max Metal, and faster Sword Intent.',
      bonuses: { maxForce: 15, maxMetal: 20, swordMult: 1.35 }
    },
    {
      id: 'starry_scholar',
      name: 'Clear Jade Mind',
      rarity: 'Rare',
      desc: 'Calm mental sea resistant to distraction. Starts with +25 Max Focus, +20 Max Spirit, and +25% Comprehension.',
      bonuses: { maxFocus: 25, maxSpirit: 20, compMult: 1.25 }
    },
    {
      id: 'iron_body',
      name: 'Mountain Ox Physique',
      rarity: 'Uncommon',
      desc: 'Dense bone and broad breath. Starts with +30 Max Stamina, +20 Max Earth, and +20% Physique XP.',
      bonuses: { maxStamina: 30, maxEarth: 20, physMult: 1.2 }
    },
    {
      id: 'ember_vein',
      name: 'Crimson Ember Vein',
      rarity: 'Rare',
      desc: 'Fierce internal fire. Starts with +25 Max Fire, +10% Combat ATK, and +2 Wild herbs.',
      bonuses: { maxFire: 25, atkBonus: 3, startHerbs: 2 }
    },
    {
      id: 'spring_soul',
      name: 'Tranquil Spring Soul',
      rarity: 'Uncommon',
      desc: 'Born beneath rain clouds. Starts with +25 Max Water, +10 Years Lifespan, and +15% Regen.',
      bonuses: { maxWater: 25, lifespanBonus: 10, regenMult: 1.15 }
    }
  ];

  const KNOWLEDGE = {
    pocket_realm_sky: {
      id: 'pocket_realm_sky',
      title: 'The Grey Sky-Seal',
      category: 'World Lore',
      text: 'The Azurewood Pocket Realm is enclosed by an ancient spatial barrier. Legends speak of two exits: shattering the Tomb sky-seal by force, or repairing the Old Shrine rift array.'
    },
    shrine_array_clue: {
      id: 'shrine_array_clue',
      title: 'Moss-Covered Array Nodes',
      category: 'Array Discovery',
      text: 'Beneath the Old Shrine altar lie dormant spatial conduits. Deciphering runes here builds Array Lore and reveals the Spatial Rift blueprint.'
    },
    spatial_rift_blueprint: {
      id: 'spatial_rift_blueprint',
      title: 'Spatial Rift Array Blueprint',
      category: 'Ascension Path',
      text: 'Requires Array Lore Lv.3, Max Focus 105+, Spirit fragments, River iron, and balanced Spirit/Water/Earth reserves to step peacefully into Tier 2.'
    },
    sword_tomb_clue: {
      id: 'sword_tomb_clue',
      title: 'Echoes of the Sword Tomb',
      category: 'Martial Discovery',
      text: 'Lingering sword intent saturates the Sealed Sword Tomb. Meditating before the Sword Stele tempers Sword Intent and reveals Void-Cleaving arts.'
    },
    void_shatter_way: {
      id: 'void_shatter_way',
      title: 'Void-Shattering Ascension',
      category: 'Ascension Path',
      text: 'With Qi Condensation III, strong Physique, Sword Intent Lv.3, and the Tomb Void-Blade Guardian defeated, one strike can tear open the Tier 1 barrier.'
    },
    mortal_continent_arrival: {
      id: 'mortal_continent_arrival',
      title: 'Beyond the Pocket Realm',
      category: 'Cosmic Tier 2',
      text: 'You have crossed into the Mortal Continent! Spiritual density has nearly doubled, opening paths toward Foundation Establishment and the Star Systems beyond.'
    }
  };

  global.EP_DATA = {
    REALMS,
    WORLDS,
    LOCATIONS,
    RESOURCE_META,
    MATERIAL_META,
    ROUTINES,
    SKILLS_META,
    ACTIONS,
    TECHNIQUES,
    BARRIER_PATHS,
    COMPANIONS,
    ENCOUNTERS,
    FATES,
    KNOWLEDGE
  };
})(window);
