

(() => {
  if (typeof window === 'undefined') return;
  if (typeof window.registerCharacter !== 'function') return;

  const YOYO_BODY_COLOR = '#ff8a2a';
  const YOYO_HP_COLOR = '#2f7bff';

  const YOYO_PROJECTILE_SPEED = 320;
  const YOYO_OUT_DISTANCE = 520;
  const YOYO_RETURN_SPEED_MULT = 1.35;
  const YOYO_DAMAGE_MULT = 6.0;
  const YOYO_HIT_COOLDOWN = 0.18;
  const YOYO_ABILITY_COOLDOWN = 2.0;
  const YOYO_PARRY_HEAL = 10;
  const YOYO_PARRY_WINDOW_PX = 68;
  const YOYO_PARRY_OUT_SPEED_MULT = 1.15;
  const YOYO_PARRY_MAX_CHAIN = 2;
  const YOYO_PARRY_EXPLODE_R = 52;
  const YOYO_PARRY_EXPLODE_DMG_MULT = 0.55;
  const JOJO_BLAST_COOLDOWN = 6.0;
  const JOJO_BLAST_RADIUS = 90;
  const JOJO_BLAST_OFFSET = 54;
  const JOJO_BLAST_DAMAGE_MULT = 4.5;
  const JOJO_WALK_THE_DOG_HOLD = 5.0;
  const JOJO_WALK_THE_DOG_COOLDOWN = 10.0;
  const JOJO_LOCK_COOLDOWN = 20.0;
  const JOJO_LOCK_ORBIT_SPEED = 10.0;

  const HUD_COOLDOWN_TOTAL = YOYO_ABILITY_COOLDOWN;

  const s = {
    // Track which enemies have been hit recently by our yoyo bullets.
    // key: enemy object reference
    // val: remaining cooldown seconds
    recentHits: new Map(),
    yoyoCd: 0,
    parryChain: 0,
    blastCd: 0,
    walkDogCd: 0,
    lockCd: 0
  };

  let hud = {
    root: null,
    ring: null,
    num: null,
    qRing: null,
    qNum: null,
    eRing: null,
    eNum: null,
    rRing: null,
    rNum: null
  };

  function getP(api) {
    return (api && api.player) ? api.player : null;
  }

  function effOutDistance(api) {
    const p = getP(api);
    const m = p ? (p.iconJojoStringMult || 1) : 1;
    return Math.max(50, YOYO_OUT_DISTANCE * m);
  }

  function effOutSpeed(api) {
    const p = getP(api);
    const m = p ? (p.iconJojoOutSpeedMult || 1) : 1;
    return Math.max(10, YOYO_PROJECTILE_SPEED * m);
  }

  function effReturnSpeed(api) {
    return Math.max(10, YOYO_PROJECTILE_SPEED);
  }

  function effParryWindowPx(api) {
    const p = getP(api);
    const m = p ? (p.iconJojoParryWindowMult || 1) : 1;
    return Math.max(1, YOYO_PARRY_WINDOW_PX * m);
  }

  function effAllCdDelta(api) {
    const p = getP(api);
    return p ? (p.iconJojoAllCdDelta || 0) : 0;
  }

  function effYoyoCd(api) {
    const p = getP(api);
    const dAll = effAllCdDelta(api);
    const d = p ? (p.iconJojoYoyoCdDelta || 0) : 0;
    return Math.max(0.25, YOYO_ABILITY_COOLDOWN + dAll + d);
  }

  function effBlastCd(api) {
    return Math.max(0.25, JOJO_BLAST_COOLDOWN + effAllCdDelta(api));
  }

  function effWalkDogCd(api) {
    return Math.max(0.25, JOJO_WALK_THE_DOG_COOLDOWN + effAllCdDelta(api));
  }

  function effLockCd(api) {
    return Math.max(0.25, JOJO_LOCK_COOLDOWN + effAllCdDelta(api));
  }

  function clamp(n, min, max) { return Math.max(min, Math.min(max, n)); }

  function fmt1(n) {
    const x = (typeof n === 'number') ? n : Number(n);
    if (!isFinite(x)) return '0.0';
    return (Math.round(x * 10) / 10).toFixed(1);
  }

  function reset(api) {
    s.recentHits.clear();
    s.yoyoCd = 0;
    s.parryChain = 0;
    s.blastCd = 0;
    s.walkDogCd = 0;
    s.lockCd = 0;
    updateHud(api);
  }

  function enforceMaxString(api, b) {
    if (!b || b.kind !== 'yoyo') return;
    if (b.locked) return;

    const pr = api.player.r || 0;
    const br = b.r || 8;
    const maxDist = effOutDistance(api) + pr + br + 8;

    const dx = b.x - api.player.x;
    const dy = b.y - api.player.y;
    const d = Math.hypot(dx, dy);
    if (!(d > maxDist) || !isFinite(d)) return;

    const nx = dx / d;
    const ny = dy / d;
    b.x = api.player.x + nx * maxDist;
    b.y = api.player.y + ny * maxDist;
  }

  function enforceWalkDogAnchor(api, b) {
    if (!b || b.kind !== 'yoyo') return;
    if (!b.walkDog) return;
    if (!((b.holdT || 0) > 0)) return;
    if (b.locked) return;

    const pr = api.player.r || 0;
    const br = b.r || 8;
    const maxDist = effOutDistance(api) + pr + br + 8;

    const dx = api.player.x - b.x;
    const dy = api.player.y - b.y;
    const d = Math.hypot(dx, dy);
    if (!(d > maxDist) || !isFinite(d)) return;

    const nx = dx / d;
    const ny = dy / d;
    api.player.x = clamp(b.x + nx * maxDist, api.player.r, api.canvas.width - api.player.r);
    api.player.y = clamp(b.y + ny * maxDist, api.player.r, api.canvas.height - api.player.r);
  }

  function getClosestEnemy(api, fromX, fromY) {
    if (!api || !api.enemies) return null;
    let best = null;
    let bestD2 = Infinity;
    for (const e of api.enemies) {
      if (!e || e.hp <= 0) continue;
      const ex = e.x + (e.w || 0) * 0.5;
      const ey = e.y + (e.h || 0) * 0.5;
      const dx = ex - fromX;
      const dy = ey - fromY;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = { e, ex, ey };
      }
    }
    return best;
  }

  function hasActiveYoyo(api) {
    for (let i = 0; i < api.bullets.length; i++) {
      const b = api.bullets[i];
      if (b && b.kind === 'yoyo') return true;
    }
    return false;
  }

  function getActiveYoyo(api) {
    for (let i = 0; i < api.bullets.length; i++) {
      const b = api.bullets[i];
      if (b && b.kind === 'yoyo') return b;
    }
    return null;
  }

  function tryParry(api, b) {
    if (!b) return false;
    if (!b.returning) return false;
    if ((b.holdT || 0) > 0) return false;
    if (!b.parryWindow) return false;
    if (api.state.phase !== 'playing') return false;
    if ((s.parryChain || 0) >= YOYO_PARRY_MAX_CHAIN) return false;

    const dx = api.player.x - b.x;
    const dy = api.player.y - b.y;
    const d = Math.hypot(dx, dy);
    const hitDist = api.player.r + (b.r || 8) + 6;
    const w = effParryWindowPx(api);
    if (d > hitDist + w) return false;
    if (d < Math.max(0, hitDist - w * 0.5)) return false;

    // Success: heal and reflect the yoyo back out.
    api.player.hp = Math.min(api.player.maxHp, (api.player.hp || 0) + YOYO_PARRY_HEAL);

    s.parryChain = (s.parryChain || 0) + 1;
    b.parryExplodeLevel = Math.max(0, Math.min(YOYO_PARRY_MAX_CHAIN, s.parryChain || 0));

    const outDx = b.x - api.player.x;
    const outDy = b.y - api.player.y;
    const outD = Math.hypot(outDx, outDy) || 1;
    const outNx = outDx / outD;
    const outNy = outDy / outD;

    const muzzle = api.player.r + (b.r || 8) + 8;
    b.x = api.player.x + outNx * muzzle;
    b.y = api.player.y + outNy * muzzle;
    b.vx = outNx * YOYO_PROJECTILE_SPEED;
    b.vy = outNy * YOYO_PROJECTILE_SPEED;
    b.returning = false;
    b.outLeft = YOYO_OUT_DISTANCE;

    // VFX: bright parry ring + a few sparks.
    const life = 0.22;
    api.vfx.push({ kind: 'ring', x: api.player.x, y: api.player.y, r: 0, dr: 220 / life, life, maxLife: life, color: 'rgba(245,247,255,0.95)', width: 4 });
    const sparkCount = 14;
    for (let i = 0; i < sparkCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 260 + Math.random() * 520;
      api.vfx.push({
        kind: 'spark',
        x: api.player.x,
        y: api.player.y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.18 + Math.random() * 0.24,
        maxLife: 0.42,
        size: 1.4 + Math.random() * 2.2,
        color: Math.random() < 0.55 ? 'rgba(255,138,42,1)' : 'rgba(245,247,255,1)'
      });
    }

    return true;
  }

  function ensureHudRefs() {
    hud.root = document.getElementById('yoyoAbilitiesHud');
    hud.ring = document.getElementById('yoyoAbilityHud');
    hud.num = document.getElementById('yoyoAbilityNum');
    hud.qRing = document.getElementById('yoyoAbilityHud2');
    hud.qNum = document.getElementById('yoyoAbilityNum2');
    hud.eRing = document.getElementById('yoyoAbilityHud3');
    hud.eNum = document.getElementById('yoyoAbilityNum3');
    hud.rRing = document.getElementById('yoyoAbilityHud4');
    hud.rNum = document.getElementById('yoyoAbilityNum4');
  }

  function ensureHud(api) {
    ensureHudRefs();
    if (hud.root && hud.ring && hud.num && hud.qRing && hud.qNum && hud.eRing && hud.eNum && hud.rRing && hud.rNum) return;

    // Keep all YoYo UI contained in this file: create HUD dynamically.
    const root = document.createElement('div');
    root.id = 'yoyoAbilitiesHud';
    root.className = 'chance-abilities hidden';
    root.setAttribute('aria-label', 'YoYo abilities');
    // Match the general placement pattern of other HUDs.
    root.style.right = '16px';
    root.style.bottom = '16px';

    const ring = document.createElement('div');
    ring.id = 'yoyoAbilityHud';
    ring.className = 'chance-ability';
    ring.setAttribute('aria-label', 'YoYo yoyo cooldown');
    ring.setAttribute('data-key', 'SPACE');
    ring.style.setProperty('--ring', '#ff8a2a');

    const inner = document.createElement('div');
    inner.className = 'chance-ability-inner';

    const num = document.createElement('div');
    num.id = 'yoyoAbilityNum';
    num.className = 'chance-ability-num';

    inner.appendChild(num);
    ring.appendChild(inner);
    root.appendChild(ring);

    const qRing = document.createElement('div');
    qRing.id = 'yoyoAbilityHud2';
    qRing.className = 'chance-ability';
    qRing.setAttribute('aria-label', 'Blast');
    qRing.setAttribute('data-key', 'F');
    qRing.style.setProperty('--ring', '#a78bfa');

    const qInner = document.createElement('div');
    qInner.className = 'chance-ability-inner';

    const qNum = document.createElement('div');
    qNum.id = 'yoyoAbilityNum2';
    qNum.className = 'chance-ability-num';

    qInner.appendChild(qNum);
    qRing.appendChild(qInner);
    root.appendChild(qRing);

    const eRing = document.createElement('div');
    eRing.id = 'yoyoAbilityHud3';
    eRing.className = 'chance-ability';
    eRing.setAttribute('aria-label', 'Walk the Dog');
    eRing.setAttribute('data-key', 'E');
    eRing.style.setProperty('--ring', '#ffdc5a');

    const eInner = document.createElement('div');
    eInner.className = 'chance-ability-inner';

    const eNum = document.createElement('div');
    eNum.id = 'yoyoAbilityNum3';
    eNum.className = 'chance-ability-num';

    eInner.appendChild(eNum);
    eRing.appendChild(eInner);
    root.appendChild(eRing);

    const rRing = document.createElement('div');
    rRing.id = 'yoyoAbilityHud4';
    rRing.className = 'chance-ability';
    rRing.setAttribute('aria-label', 'Lock');
    rRing.setAttribute('data-key', 'R');
    rRing.style.setProperty('--ring', '#ffffff');

    const rInner = document.createElement('div');
    rInner.className = 'chance-ability-inner';

    const rNum = document.createElement('div');
    rNum.id = 'yoyoAbilityNum4';
    rNum.className = 'chance-ability-num';

    rInner.appendChild(rNum);
    rRing.appendChild(rInner);
    root.appendChild(rRing);
    document.body.appendChild(root);

    ensureHudRefs();
    updateHud(api);
  }

  function updateHud(api) {
    ensureHud(api);
    ensureHudRefs();

    const { state } = api;
    const show = state.phase !== 'title' && state.phase !== 'character';
    if (hud.root) {
      if (show) hud.root.classList.remove('hidden');
      else hud.root.classList.add('hidden');
    }
    if (!show) return;

    if (hud.num && hud.ring) {
      const cd = effYoyoCd(api);
      const t = clamp(s.yoyoCd || 0, 0, cd || 0);
      hud.num.textContent = (t > 0) ? Math.ceil(t).toString() : '';
      const p = (cd <= 0) ? 1 : (1 - (t / cd));
      hud.ring.style.setProperty('--p', clamp(p, 0, 1).toFixed(3));
    }

    if (hud.qRing && hud.qNum) {
      const b = getActiveYoyo(api);
      const enabled = !!b && api.state.phase === 'playing' && (s.blastCd || 0) <= 0;
      hud.qRing.style.display = '';
      hud.qRing.style.opacity = enabled ? '1' : '0.35';
      const cd = effBlastCd(api);
      const t = clamp(s.blastCd || 0, 0, cd || 0);
      hud.qNum.textContent = (t > 0) ? Math.ceil(t).toString() : '';
      const p = (cd <= 0) ? 1 : (1 - (t / cd));
      hud.qRing.style.setProperty('--p', enabled ? clamp(p, 0, 1).toFixed(3) : '0');
    }

    if (hud.eRing && hud.eNum) {
      const b = getActiveYoyo(api);
      const holding = !!b && (b.holdT || 0) > 0;
      const enabled = !!b && api.state.phase === 'playing' && (holding || (s.walkDogCd || 0) <= 0);
      hud.eRing.style.display = '';
      hud.eRing.style.opacity = enabled ? '1' : '0.35';
      const cd = effWalkDogCd(api);
      const wt = clamp(s.walkDogCd || 0, 0, cd || 0);
      hud.eNum.textContent = (!holding && wt > 0) ? Math.ceil(wt).toString() : '';
      const p = holding ? 1 : clamp(1 - (s.walkDogCd || 0) / cd, 0, 1);
      hud.eRing.style.setProperty('--p', enabled ? String(p) : '0');
    }

    if (hud.rRing && hud.rNum) {
      const b = getActiveYoyo(api);
      const enabled = !!b && api.state.phase === 'playing' && (b.holdT || 0) > 0 && (s.lockCd || 0) <= 0;
      hud.rRing.style.display = '';
      hud.rRing.style.opacity = enabled ? '1' : '0.35';
      const cd = effLockCd(api);
      const t = clamp(s.lockCd || 0, 0, cd || 0);
      hud.rNum.textContent = (t > 0) ? Math.ceil(t).toString() : '';
      const p = (cd <= 0) ? 1 : (1 - (t / cd));
      hud.rRing.style.setProperty('--p', enabled ? clamp(p, 0, 1).toFixed(3) : '0');
    }
  }

  function update(api, dt) {
    if (s.yoyoCd > 0) s.yoyoCd = Math.max(0, s.yoyoCd - dt);
    if (s.blastCd > 0) s.blastCd = Math.max(0, s.blastCd - dt);
    if (s.walkDogCd > 0) s.walkDogCd = Math.max(0, s.walkDogCd - dt);
    if (s.lockCd > 0) s.lockCd = Math.max(0, s.lockCd - dt);

    // Decay recent hit cooldowns
    for (const [e, t] of s.recentHits.entries()) {
      const nt = (t || 0) - dt;
      if (nt <= 0) s.recentHits.delete(e);
      else s.recentHits.set(e, nt);
    }

    // Update yoyo bullets (out then return)
    for (let i = 0; i < api.bullets.length; i++) {
      const b = api.bullets[i];
      if (!b || b.kind !== 'yoyo') continue;

      b.parryWindow = false;

      b.life = (b.life || 0) + dt;

      // Walk the Dog: pause the yoyo in place for a short duration, then retract.
      if ((b.holdT || 0) > 0) {
        b.holdT = Math.max(0, (b.holdT || 0) - dt);
        b.vx = 0;
        b.vy = 0;
        if ((b.holdT || 0) > 0) {
          // Stay frozen; do not advance other movement state.

          if (b.locked) {
            const px = api.player.x;
            const py = api.player.y;
            const dx = px - b.x;
            const dy = py - b.y;
            const r = Math.max(12, b.lockRadius || Math.hypot(dx, dy) || 60);
            b.lockRadius = r;
            b.lockAng = (b.lockAng != null) ? b.lockAng : Math.atan2(dy, dx);
            const spin = (b.ang || 0);
            const orbitSpd = JOJO_LOCK_ORBIT_SPEED + Math.abs(spin) * 0.0;
            b.lockAng += dt * orbitSpd;
            const nx = Math.cos(b.lockAng);
            const ny = Math.sin(b.lockAng);
            api.player.x = clamp(b.x + nx * r, api.player.r, api.canvas.width - api.player.r);
            api.player.y = clamp(b.y + ny * r, api.player.r, api.canvas.height - api.player.r);
          }

          // Walk-the-Dog anchor: you can't extend past the max rope length.
          enforceWalkDogAnchor(api, b);

          const speed = Math.hypot(b.vx || 0, b.vy || 0);
          const spinRate = (6 + speed * 0.05);
          b.ang = (b.ang || 0) + dt * spinRate;
          continue;
        }
        // Hold finished; ensure we retract.
        b.locked = false;
        b.lockRadius = 0;
        b.lockAng = 0;
        b.returning = true;
      }

      if (!b.returning) {
        // Auto-target: always steer toward closest living enemy while outgoing.
        if ((b.holdT || 0) <= 0 && api.state.phase === 'playing') {
          const t = getClosestEnemy(api, b.x, b.y);
          if (t) {
            const [nx, ny] = api.norm(t.ex - b.x, t.ey - b.y);
            const spd = effOutSpeed(api);
            b.vx = nx * spd;
            b.vy = ny * spd;
          }
        }

        b.outLeft = (b.outLeft || 0) - effOutSpeed(api) * dt;
        if ((b.outLeft || 0) <= 0) {
          b.outLeft = 0;
          b.returning = true;
        }
      }

      // If we approach the screen edge, start returning.
      // (main.js removes bullets that touch the bounds unless rebound>0)
      if (!b.returning) {
        const r = b.r || 10;
        if (b.x - r < 2 || b.x + r > api.canvas.width - 2 || b.y - r < 2 || b.y + r > api.canvas.height - 2) {
          b.holdT = 0;
          b.returning = true;
        }
      }

      if (b.returning) {
        const dx = api.player.x - b.x;
        const dy = api.player.y - b.y;
        const [nx, ny] = api.norm(dx, dy);
        const speed = effReturnSpeed(api);
        b.vx = nx * speed;
        b.vy = ny * speed;

        // Remove once it gets back close to player
        const d = Math.hypot(dx, dy);
        const hitDist = api.player.r + (b.r || 8) + 6;

        // Indicator: flash pink when within the parry window distance.
        if ((b.holdT || 0) <= 0) {
          const w = effParryWindowPx(api);
          if (d <= hitDist + w && d >= Math.max(0, hitDist - w * 0.5)) {
            b.parryWindow = true;
          }
        }

        if (d <= hitDist) {
          // Mark as expired; main loop will remove on range<=0. But also hard-remove for safety.
          // Start cooldown on catch (yoyo successfully returns to the player).
          s.yoyoCd = effYoyoCd(api);
          s.parryChain = 0;
          b.range = 0;
        }
      }

      // Purely visual spin
      const speed = Math.hypot(b.vx || 0, b.vy || 0);
      const spinRate = (6 + speed * 0.05);
      b.ang = (b.ang || 0) + dt * spinRate;

      // Keep string at a fixed max length regardless of player movement.
      enforceMaxString(api, b);
    }

    updateHud(api);
  }

  function throwYoyo(api) {
    const { player } = api;

    // Only allow one active yoyo at a time to make the mechanic readable.
    if (hasActiveYoyo(api)) return;

    const target = getClosestEnemy(api, player.x, player.y);
    const dx = target ? (target.ex - player.x) : ((api.state.controlMode === 'mouse' ? api.input.mouse.x : api.aim.x) - player.x);
    const dy = target ? (target.ey - player.y) : ((api.state.controlMode === 'mouse' ? api.input.mouse.y : api.aim.y) - player.y);
    const d = api.norm(dx, dy);
    const nx = d[0];
    const ny = d[1];

    const muzzle = player.r + 8;
    const baseDamage = player.damage * YOYO_DAMAGE_MULT;

    api.bullets.push({
      kind: 'yoyo',
      x: player.x + nx * muzzle,
      y: player.y + ny * muzzle,
      r: 20,
      vx: nx * effOutSpeed(api),
      vy: ny * effOutSpeed(api),
      damage: baseDamage,
      isCrit: false,
      critMult: 1,
      range: 999999,
      pierce: 999,
      explosionRadius: 0,
      rebound: 999,
      homingDeg: 0,
      returning: false,
      holdT: 0,
      walkDog: false,
      outLeft: effOutDistance(api),
      ang: 0
    });
  }

  function onKeyDown(api, e) {
    if (api.state.phase === 'title' || api.state.phase === 'character') return false;
    if (e.code === 'Space') {
      const b = getActiveYoyo(api);
      if (b) {
        // YoYo is already active. Parry is only triggered by the Blast ability during the parry window.
        // Consume Space so the base game doesn't treat it as a dash/ability input.
        return true;
      }

      if ((s.yoyoCd || 0) > 0) return true;
      throwYoyo(api);
      return true;
    }
    if (e.code === 'KeyF') {
      const b = getActiveYoyo(api);
      if (!b) return false;
      if (api.state.phase !== 'playing') return true;
      if ((s.blastCd || 0) > 0) return true;

      // Forward blast
      const tx = (api.state.controlMode === 'mouse' ? api.input.mouse.x : api.aim.x);
      const ty = (api.state.controlMode === 'mouse' ? api.input.mouse.y : api.aim.y);
      const [nx, ny] = api.norm(tx - api.player.x, ty - api.player.y);
      const bx = api.player.x + nx * JOJO_BLAST_OFFSET;
      const by = api.player.y + ny * JOJO_BLAST_OFFSET;

      if (typeof api.dealExplosionDamage === 'function') {
        const dmg = (api.player.damage || 1) * JOJO_BLAST_DAMAGE_MULT;
        api.dealExplosionDamage(bx, by, JOJO_BLAST_RADIUS, dmg);
      } else if (typeof api.spawnExplosionVfx === 'function') {
        api.spawnExplosionVfx(bx, by, JOJO_BLAST_RADIUS);
      }

      // Parry only if timed during the YoYo parry window.
      const didParry = tryParry(api, b);

      // Successful parry resets the blast cooldown.
      s.blastCd = didParry ? 0 : effBlastCd(api);
      updateHud(api);
      return true;
    }
    if (e.code === 'KeyE') {
      const b = getActiveYoyo(api);
      if (!b) return false;
      if ((b.holdT || 0) > 0) {
        b.holdT = 0;
        b.returning = true;
      } else {
        if ((s.walkDogCd || 0) > 0) return true;
        b.walkDog = true;
        b.holdT = JOJO_WALK_THE_DOG_HOLD;
        b.returning = true;
        b.vx = 0;
        b.vy = 0;
        s.walkDogCd = effWalkDogCd(api);
      }
      return true;
    }
    if (e.code === 'KeyR') {
      const b = getActiveYoyo(api);
      if (!b) return false;
      if (api.state.phase !== 'playing') return true;
      if ((b.holdT || 0) <= 0) return true;
      if ((s.lockCd || 0) > 0) return true;

      b.locked = true;
      b.lockRadius = 0;
      b.lockAng = null;
      s.lockCd = effLockCd(api);
      return true;
    }
    return false;
  }

  function fire(api) {
    const { player, fireBullet } = api;
    const originalDamage = player.damage;
    player.damage = originalDamage * 0.5;
    fireBullet();
    player.damage = originalDamage;
  }

  function drawBullet(api, b, ctx) {
    if (!b || b.kind !== 'yoyo') return false;

    // Draw string
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(api.player.x, api.player.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();

    // Draw yoyo body
    ctx.translate(b.x, b.y);
    ctx.rotate(b.ang || 0);

    if ((b.holdT || 0) > 0) {
      const t = (b.life || 0) * 6;
      const pulse = 1 + 0.06 * Math.sin(t);
      const br = ((b.r || 10) + 10) * pulse;
      ctx.save();
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(255,220,90,0.75)';
      ctx.beginPath();
      ctx.arc(0, 0, br, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath();
      ctx.arc(0, 0, br - 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (!b.returning) {
      const t = (b.life || 0) * 6;
      const pulse = 1 + 0.05 * Math.sin(t);
      const br = ((b.r || 10) + 8) * pulse;
      ctx.save();
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(255,138,42,0.55)';
      ctx.beginPath();
      ctx.arc(0, 0, br, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const parryFlash = !!b.parryWindow && (b.returning && (b.holdT || 0) <= 0);
    const flashT = parryFlash ? ((b.life || 0) * 18) : 0;
    const flash01 = parryFlash ? (0.5 + 0.5 * Math.sin(flashT)) : 0;
    const baseFill = parryFlash
      ? `rgba(${Math.round(255 * (1 - 0.25 * flash01))},${Math.round(180 * (1 - 0.55 * flash01))},${Math.round(60 * (1 - 0.25 * flash01) + 210 * (0.25 * flash01))},0.95)`
      : 'rgba(255,180,60,0.95)';
    const baseStroke = parryFlash ? 'rgba(255,79,216,0.95)' : 'rgba(0,0,0,0.55)';

    ctx.fillStyle = baseFill;
    ctx.strokeStyle = baseStroke;
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.arc(0, 0, b.r || 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (parryFlash) {
      const pr = (b.r || 10) + 10 + 6 * flash01;
      ctx.save();
      ctx.lineWidth = 3;
      ctx.strokeStyle = `rgba(255,79,216,${0.35 + 0.35 * flash01})`;
      ctx.beginPath();
      ctx.arc(0, 0, pr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // White cross detail
    const cr = Math.max(4, (b.r || 10) * 0.55);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = Math.max(2, Math.round((b.r || 10) * 0.18));
    ctx.beginPath();
    ctx.moveTo(-cr, 0);
    ctx.lineTo(cr, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -cr);
    ctx.lineTo(0, cr);
    ctx.stroke();
    ctx.restore();

    // Spinning stripes
    const rr = Math.max(2, (b.r || 10) - 5);
    ctx.lineWidth = Math.max(2, Math.round((b.r || 10) * 0.15));
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    for (let k = 0; k < 4; k++) {
      const a0 = (b.ang || 0) * 1.3 + k * (Math.PI / 2);
      ctx.beginPath();
      ctx.arc(0, 0, rr, a0, a0 + Math.PI / 3);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    const innerR = Math.max(2, (b.r || 10) - 4);
    const gapCount = 5;
    const gap = 0.22;
    const seg = (Math.PI * 2 - gapCount * gap) / gapCount;
    for (let k = 0; k < gapCount; k++) {
      const a0 = k * (seg + gap);
      ctx.beginPath();
      ctx.arc(0, 0, innerR, a0, a0 + seg);
      ctx.stroke();
    }

    ctx.restore();
    return true;
  }

  function onBulletEnemyHit(api, b, e, bulletIndex, enemyIndex) {
    if (!b || b.kind !== 'yoyo') return false;
    if (!e || e.hp <= 0) return true;

    // Prevent the default handler from deleting our yoyo bullet.
    // Also prevent multi-hit every frame while overlapping.
    const cd = s.recentHits.get(e) || 0;
    if (cd > 0) return true;
    s.recentHits.set(e, YOYO_HIT_COOLDOWN);

    const wasAlive = e.hp > 0;
    const dmg = b.damage;
    e.hp -= dmg;
    api.hitTexts.push({ x: b.x, y: b.y, text: '-' + fmt1(dmg), life: 0.6, vy: -30 });
    if (wasAlive && e.hp <= 0) api.registerKill();

    if ((b.parryExplodeLevel || 0) > 0 && typeof api.dealExplosionDamage === 'function') {
      const cx = e.x + e.w / 2;
      const cy = e.y + e.h / 2;
      const lvl = Math.max(1, Math.min(YOYO_PARRY_MAX_CHAIN, b.parryExplodeLevel || 1));
      const r = YOYO_PARRY_EXPLODE_R * lvl;
      const baseDmg = (b.damage || 0) * YOYO_PARRY_EXPLODE_DMG_MULT * lvl;
      api.dealExplosionDamage(cx, cy, r, baseDmg);
      b.parryExplodeLevel = 0;
    }

    // Small recoil: reverse direction briefly if still going out.
    if (!b.returning) b.returning = true;

    return true;
  }

  function isMovementLocked(api) {
    const b = getActiveYoyo(api);
    if (!b) return false;
    if (b.walkDog && (b.holdT || 0) > 0) return false;
    return true;
  }

  window.registerCharacter({
    id: 'jojo',
    name: 'Jojo',
    color: YOYO_BODY_COLOR,
    hpColor: YOYO_HP_COLOR,
    init: (api) => { ensureHud(api); reset(api); },
    reset: (api) => reset(api),
    update: (api, dt) => update(api, dt),
    updateHud: (api) => updateHud(api),
    onKeyDown: (api, e) => onKeyDown(api, e),
    isMovementLocked: (api) => isMovementLocked(api),
    fire: (api) => fire(api),
    drawBullet: (api, b, ctx) => drawBullet(api, b, ctx),
    onBulletEnemyHit: (api, b, e, bulletIndex, enemyIndex) => onBulletEnemyHit(api, b, e, bulletIndex, enemyIndex)
  });
})();
