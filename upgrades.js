(() => {
  if (typeof window === 'undefined') return;

  const UPGRADES = [
    { id: 1, title: 'Damage', desc: '+1 damage per shot', rarity: 'common', apply: (player) => { player.damage += 1; } },
    { id: 2, title: 'Fire Rate', desc: '+2 shots/s', rarity: 'common', apply: (player) => { player.shotInterval = Math.max(0.05, player.shotInterval - 0.04); } },
    { id: 3, title: 'Player Speed', desc: '+4 movement speed', rarity: 'common', apply: (player) => { player.speed += 4; } },
    { id: 4, title: 'Range', desc: '+20 range', rarity: 'common', apply: (player) => { player.range += 20; } },
    { id: 5, title: 'Projectile Speed', desc: '+5 projectile speed', rarity: 'common', apply: (player) => { player.projectileSpeed += 5; } },
    { id: 25, title: 'Crit Chance', desc: '+5% crit chance', rarity: 'common', apply: (player) => { player.critChance += 0.05; } },
    { id: 26, title: 'Crit Damage', desc: '+20% crit damage', rarity: 'common', apply: (player) => { player.critDamage += 0.20; } },

    { id: 27, title: 'Crit Chance', desc: '+8% crit chance', rarity: 'uncommon', apply: (player) => { player.critChance += 0.08; } },
    { id: 28, title: 'Crit Damage', desc: '+35% crit damage', rarity: 'uncommon', apply: (player) => { player.critDamage += 0.35; } },

    { id: 29, title: 'Crit Chance', desc: '+12% crit chance', rarity: 'rare', apply: (player) => { player.critChance += 0.12; } },
    { id: 30, title: 'Crit Damage', desc: '+50% crit damage', rarity: 'rare', apply: (player) => { player.critDamage += 0.50; } },

    { id: 15, title: 'Damage', desc: '+2 damage per shot', rarity: 'uncommon', apply: (player) => { player.damage += 2; } },
    { id: 16, title: 'Fire Rate', desc: '+3 shots/s', rarity: 'uncommon', apply: (player) => { player.shotInterval = Math.max(0.05, player.shotInterval - 0.06); } },
    { id: 17, title: 'Player Speed', desc: '+6 movement speed', rarity: 'uncommon', apply: (player) => { player.speed += 6; } },
    { id: 18, title: 'Range', desc: '+30 range', rarity: 'uncommon', apply: (player) => { player.range += 30; } },
    { id: 19, title: 'Projectile Speed', desc: '+8 projectile speed', rarity: 'uncommon', apply: (player) => { player.projectileSpeed += 8; } },

    { id: 20, title: 'Damage', desc: '+3 damage per shot', rarity: 'rare', apply: (player) => { player.damage += 3; } },
    { id: 21, title: 'Fire Rate', desc: '+4 shots/s', rarity: 'rare', apply: (player) => { player.shotInterval = Math.max(0.05, player.shotInterval - 0.076); } },
    { id: 22, title: 'Player Speed', desc: '+8 movement speed', rarity: 'rare', apply: (player) => { player.speed += 8; } },
    { id: 23, title: 'Range', desc: '+38 range', rarity: 'rare', apply: (player) => { player.range += 38; } },
    { id: 24, title: 'Projectile Speed', desc: '+10 projectile speed', rarity: 'rare', apply: (player) => { player.projectileSpeed += 10; } },

    { id: 6, title: 'Pierce', desc: '+1 pierce (50% damage after pierce)', rarity: 'uncommon', apply: (player) => { player.pierce += 1; } },
    { id: 7, title: 'Explosion Radius', desc: '+24 explosion radius (enables explosions)', rarity: 'rare', apply: (player) => { player.explosionRadius += 24; } },
    { id: 9, title: 'Homing', desc: '+10° homing turn rate', rarity: 'uncommon', apply: (player) => { player.homingDeg += 10; } },
    { id: 11, title: 'Max Health', desc: '+10 max HP', rarity: 'uncommon', apply: (player) => { player.maxHp += 10; player.hp = Math.min(player.maxHp, player.hp + 10); } },
    { id: 12, title: 'Regeneration', desc: '+1 HP every 2 seconds', rarity: 'rare', apply: (player) => { player.regenPerTick += 1; } },
    { id: 13, title: 'Life Steal', desc: '+1 HP per kill', rarity: 'legendary', apply: (player) => { player.lifeStealPerKill += 1; } },
    { id: 14, title: 'Luck', desc: 'Common -10%. Other rarities split +10%', rarity: 'uncommon', apply: (player) => { player.luck += 1; } }
  ];

  const UPGRADE_BY_ID = Object.create(null);
  for (const u of UPGRADES) UPGRADE_BY_ID[u.id] = u;

  let ctx = null;

  function init(getCtx) {
    ctx = (typeof getCtx === 'function') ? getCtx : null;
  }

  function getContext() {
    if (!ctx) return null;
    try { return ctx(); } catch { return null; }
  }

  function getRarityWeights(player) {
    const l = Math.max(0, Math.floor((player && player.luck) || 0));
    const common = Math.max(0, 150 - 30 * l);
    const uncommon = 75 + 10 * l;
    const rare = 45 + 10 * l;
    const legendary = 30 + 10 * l;
    return { common, uncommon, rare, legendary, total: common + uncommon + rare + legendary };
  }

  function rollRarity(player) {
    const w = getRarityWeights(player);
    if (w.total <= 0) return 'common';
    let r = Math.random() * w.total;
    if ((r -= w.common) < 0) return 'common';
    if ((r -= w.uncommon) < 0) return 'uncommon';
    if ((r -= w.rare) < 0) return 'rare';
    return 'legendary';
  }

  function getCharacterFilteredIds(available, currentCharacter) {
    const isRyan = !!(currentCharacter && currentCharacter.id === 'ryan');
    if (!isRyan) return available;
    return available.filter(id => !(id === 6 || id === 5 || id === 19 || id === 24 || id === 9));
  }

  function getOfferIds(count) {
    const c = getContext();
    const player = c && c.player;
    const currentCharacter = c && c.currentCharacter;

    let available = UPGRADES.map(u => u.id);
    available = getCharacterFilteredIds(available, currentCharacter);

    const picks = [];
    const targetRarities = [];
    while (targetRarities.length < count) targetRarities.push(rollRarity(player));

    for (const rar of targetRarities) {
      let pool = available.filter(id => {
        const u = UPGRADE_BY_ID[id];
        return u && u.rarity === rar;
      });
      if (pool.length === 0) pool = available;
      const i = Math.floor(Math.random() * pool.length);
      const id = pool[i];
      picks.push(id);
      const chosen = UPGRADE_BY_ID[id];
      const chosenTitle = (chosen && chosen.title) ? chosen.title : null;
      available = available.filter(xid => {
        if (xid === id) return false;
        if (!chosenTitle) return true;
        const u = UPGRADE_BY_ID[xid];
        return !(u && u.title === chosenTitle);
      });
    }

    return picks;
  }

  function fillUpgradeSelect(selectEl) {
    if (!selectEl) return;
    selectEl.innerHTML = '';
    for (const u of UPGRADES) {
      const rarity = (u && u.rarity) ? u.rarity : 'common';
      const rarityLabel = rarity.charAt(0).toUpperCase() + rarity.slice(1);
      const opt = document.createElement('option');
      opt.value = String(u.id);
      opt.textContent = '[' + rarityLabel + '] ' + u.title;
      selectEl.appendChild(opt);
    }
  }

  function applyUpgrade(id) {
    const c = getContext();
    const player = c && c.player;
    const up = UPGRADE_BY_ID[id];
    if (up && typeof up.apply === 'function' && player) up.apply(player);
  }

  function upgradeMeta(id) {
    const up = UPGRADE_BY_ID[id];
    if (!up) return { title: 'Unknown', desc: '', rarity: 'common' };
    return { title: up.title, desc: up.desc, rarity: up.rarity || 'common' };
  }

  const ICON_UPGRADES_BY_CHARACTER_ID = {
    ryan: [
      {
        id: 1001,
        title: 'Changed Contract',
        desc: 'Nanami\'s ability has +5 seconds of buffed time.',
        rarity: 'icon',
        apply: (c) => {
          const p = c && c.player;
          if (!p) return;
          p.iconRyanNanamiBuffBonus = (p.iconRyanNanamiBuffBonus || 0) + 5;
        }
      },
      {
        id: 1002,
        title: 'Backshot',
        desc: 'Throwing your sword makes it go behind you for half its range before returning.',
        rarity: 'icon',
        apply: (c) => {
          const p = c && c.player;
          if (!p) return;
          p.iconRyanBackshot = true;
        }
      },
      {
        id: 1003,
        title: 'Bait and Switch (One Time)',
        desc: 'Using the dummy automatically teleports you to a random corner (once).',
        rarity: 'icon',
        apply: (c) => {
          const p = c && c.player;
          if (!p) return;
          p.iconRyanBaitAndSwitch = true;
          p.iconRyanBaitAndSwitchUsed = false;
        }
      },
      {
        id: 1004,
        title: 'Longer Dash',
        desc: 'Your dash is 50% further.',
        rarity: 'icon',
        apply: (c) => {
          const p = c && c.player;
          if (!p) return;
          p.iconRyanDashMult = (p.iconRyanDashMult || 1) * 1.5;
        }
      },
      {
        id: 1005,
        title: 'Faster Abilitys',
        desc: 'Nanami downtime, sword throw and dummy are all reduced cooldowns by -1.',
        rarity: 'icon',
        apply: (c) => {
          const p = c && c.player;
          if (!p) return;
          p.iconRyanSwordCdDelta = (p.iconRyanSwordCdDelta || 0) - 1;
          p.iconRyanDummyCdDelta = (p.iconRyanDummyCdDelta || 0) - 1;
          p.iconRyanNanamiNerfDelta = (p.iconRyanNanamiNerfDelta || 0) - 1;
        }
      }
    ],
    bill: [
      {
        id: 1301,
        title: 'Faster Reload',
        desc: '-2 seconds on grappling hook.',
        rarity: 'icon',
        apply: (c) => {
          const p = c && c.player;
          if (!p) return;
          p.iconBillGrappleCdDelta = (p.iconBillGrappleCdDelta || 0) - 2;
        }
      },
      {
        id: 1302,
        title: 'Larger Stomp',
        desc: 'x1.5 stomp size.',
        rarity: 'icon',
        apply: (c) => {
          const p = c && c.player;
          if (!p) return;
          p.iconBillShockwaveRMult = (p.iconBillShockwaveRMult || 1) * 1.5;
        }
      },
      {
        id: 1303,
        title: 'More Neurons',
        desc: '-1 second off all abilitys.',
        rarity: 'icon',
        apply: (c) => {
          const p = c && c.player;
          if (!p) return;
          p.iconBillGrappleCdDelta = (p.iconBillGrappleCdDelta || 0) - 1;
          p.iconBillSwordCdDelta = (p.iconBillSwordCdDelta || 0) - 1;
          p.iconBillShockwaveCdDelta = (p.iconBillShockwaveCdDelta || 0) - 1;
        }
      },
      {
        id: 1304,
        title: 'Swift Reload',
        desc: '-2 seconds off the bat.',
        rarity: 'icon',
        apply: (c) => {
          const p = c && c.player;
          if (!p) return;
          p.iconBillSwordCdDelta = (p.iconBillSwordCdDelta || 0) - 2;
        }
      },
      {
        id: 1305,
        title: 'Hair Ties',
        desc: 'Shooting an enemy has a +10% chance to slow them by 10%.',
        rarity: 'icon',
        apply: (c) => {
          const p = c && c.player;
          if (!p) return;
          p.iconHairTies = true;
        }
      },
      {
        id: 1306,
        title: 'Born Lucky',
        desc: 'plus 5 luck',
        rarity: 'icon',
        apply: (c) => {
          const p = c && c.player;
          if (!p) return;
          p.luck = (p.luck || 0) + 5;
        }
      }
    ],
    jojo: [
      {
        id: 1101,
        title: 'Longer String',
        desc: 'The YoYo can go 25% further.',
        rarity: 'icon',
        apply: (c) => {
          const p = c && c.player;
          if (!p) return;
          p.iconJojoStringMult = (p.iconJojoStringMult || 1) * 1.25;
        }
      },
      {
        id: 1102,
        title: 'Harder Throw',
        desc: 'The YoYo travels faster when going out, but its retracting speed stays the same.',
        rarity: 'icon',
        apply: (c) => {
          const p = c && c.player;
          if (!p) return;
          p.iconJojoOutSpeedMult = (p.iconJojoOutSpeedMult || 1) * 1.25;
        }
      },
      {
        id: 1103,
        title: 'Faster Abilitys',
        desc: '-1 second on all abilitys.',
        rarity: 'icon',
        apply: (c) => {
          const p = c && c.player;
          if (!p) return;
          p.iconJojoAllCdDelta = (p.iconJojoAllCdDelta || 0) - 1;
        }
      },
      {
        id: 1104,
        title: 'More Pink',
        desc: 'The YoYo turns pink faster, increasing the parry window.',
        rarity: 'icon',
        apply: (c) => {
          const p = c && c.player;
          if (!p) return;
          p.iconJojoParryWindowMult = (p.iconJojoParryWindowMult || 1) * 1.25;
        }
      },
      {
        id: 1105,
        title: 'Quick Charge',
        desc: 'The YoYo recharges -2 seconds faster.',
        rarity: 'icon',
        apply: (c) => {
          const p = c && c.player;
          if (!p) return;
          p.iconJojoYoyoCdDelta = (p.iconJojoYoyoCdDelta || 0) - 2;
        }
      }
    ],
    chance: [
      {
        id: 1201,
        title: 'Unconditional Luck',
        desc: 'You get better spins more often on the slot machine.',
        rarity: 'icon',
        apply: (c) => {
          const p = c && c.player;
          if (!p) return;
          p.iconChanceUnconditionalLuck = true;
        }
      },
      {
        id: 1202,
        title: 'Lucky Draws',
        desc: 'Better luck on upgrades.',
        rarity: 'icon',
        apply: (c) => {
          const p = c && c.player;
          if (!p) return;
          p.luck = (p.luck || 0) + 3;
          p.iconChanceLuckyDraws = true;
        }
      },
      {
        id: 1203,
        title: 'Gambler\'s Mentality',
        desc: 'If you have no rerolls, you can go into reroll debt (stuck with results for 3 rounds).',
        rarity: 'icon',
        apply: (c) => {
          const p = c && c.player;
          if (!p) return;
          p.iconChanceGamblerMentality = true;
        }
      },
      {
        id: 1204,
        title: 'Uneven Odds',
        desc: 'Coin flips have a +25% chance to reload abilities.',
        rarity: 'icon',
        apply: (c) => {
          const p = c && c.player;
          if (!p) return;
          p.iconChanceUnevenOdds = true;
        }
      },
      {
        id: 1205,
        title: 'Idle Death Gamble',
        desc: 'Replaces your R ability: become invincible (not invisible).',
        rarity: 'icon',
        apply: (c) => {
          const p = c && c.player;
          if (!p) return;
          p.iconChanceIdleDeathGamble = true;
        }
      }
    ]
  };

  const DEFAULT_ICON_UPGRADES = [
    {
      id: 9001,
      title: 'Survivor Instinct',
      desc: '+10 max HP.',
      rarity: 'icon',
      apply: (c) => {
        const p = c && c.player;
        if (!p) return;
        p.maxHp = (p.maxHp || 0) + 10;
        p.hp = Math.min(p.maxHp, (p.hp || 0) + 10);
      }
    },
    {
      id: 9002,
      title: 'Deadeye',
      desc: '+1 damage.',
      rarity: 'icon',
      apply: (c) => {
        const p = c && c.player;
        if (!p) return;
        p.damage = (p.damage || 0) + 1;
      }
    },
    {
      id: 9003,
      title: 'Quick Hands',
      desc: '+2 shots/s.',
      rarity: 'icon',
      apply: (c) => {
        const p = c && c.player;
        if (!p) return;
        p.shotInterval = Math.max(0.05, (p.shotInterval || 0.16) - 0.04);
      }
    },
    {
      id: 9004,
      title: 'Footwork',
      desc: '+4 movement speed.',
      rarity: 'icon',
      apply: (c) => {
        const p = c && c.player;
        if (!p) return;
        p.speed = (p.speed || 0) + 4;
      }
    }
  ];

  const ICON_UPGRADE_BY_ID = Object.create(null);
  for (const k of Object.keys(ICON_UPGRADES_BY_CHARACTER_ID)) {
    for (const u of ICON_UPGRADES_BY_CHARACTER_ID[k]) ICON_UPGRADE_BY_ID[u.id] = u;
  }
  for (const u of DEFAULT_ICON_UPGRADES) ICON_UPGRADE_BY_ID[u.id] = u;

  function getIconPoolForCharacter(currentCharacter) {
    const id = currentCharacter && currentCharacter.id;
    const pool = (id && ICON_UPGRADES_BY_CHARACTER_ID[id]) ? ICON_UPGRADES_BY_CHARACTER_ID[id] : DEFAULT_ICON_UPGRADES;
    return pool.slice();
  }

  function getIconOfferIds(count) {
    const c = getContext();
    const currentCharacter = c && c.currentCharacter;
    let pool = getIconPoolForCharacter(currentCharacter);
    const picks = [];
    const n = Math.max(1, Math.min(count || 1, pool.length));
    while (picks.length < n && pool.length > 0) {
      const i = Math.floor(Math.random() * pool.length);
      const u = pool[i];
      picks.push(u.id);
      pool.splice(i, 1);
    }
    return picks;
  }

  function applyIconUpgrade(id) {
    const c = getContext();
    const up = ICON_UPGRADE_BY_ID[id];
    if (up && typeof up.apply === 'function') up.apply(c);
  }

  function iconUpgradeMeta(id) {
    const up = ICON_UPGRADE_BY_ID[id];
    if (!up) return { title: 'Unknown', desc: '', rarity: 'icon' };
    return { title: up.title, desc: up.desc, rarity: up.rarity || 'icon' };
  }

  window.Upgrades = {
    init,
    getOfferIds,
    fillUpgradeSelect,
    applyUpgrade,
    upgradeMeta
  };

  window.IconUpgrades = {
    init,
    getOfferIds: getIconOfferIds,
    applyUpgrade: applyIconUpgrade,
    upgradeMeta: iconUpgradeMeta
  };
})();
