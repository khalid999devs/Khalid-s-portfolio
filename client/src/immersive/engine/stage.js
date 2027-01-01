import { backOnline, isOffline } from '../../utils/connection';
import { ALL, COARSE, createDots, SIDE } from './dots';
import { CALM, FULL, levelNow, LIGHT, setLevel, slowFrom } from '../../animations/level';
import { blend } from '../../animations/blend';
import { createGovernor, LEVELS, SEVERE_MS } from './quality';
import { EXTRA, KIND, ROBOT, SHEET } from './shaders';
import { sorted } from './sorting';
import { pixelsOf } from './picture';
import { numbersOf, SLOTS, sourceOf } from './source';
import { clamp, smooth } from '../../utils/numbers';

const WAIT_MS = 900; // the galaxy is seen before it gathers
const SEEN_MS = 500; // and was already seen on the way here
const ARRIVE_MS = 3000;
const MOST_PIXELS = 4e6;
// These scenes fill the width.
const BROAD = [KIND.agents, KIND.bits];
// Where each file of a shape begins.
const PARTS = [0, 10000, 20000];
const FAIR_MS = 3000;
const LOST_MS = 8000; // for a drawing context that was taken away
const HEAL_S = 0.35; // from changed numbers back to the real ones
const SPRING = 5; // how fast the dots follow the page
const ASIDE = 8; // and how fast they make room for the code
const ratioOf = ({ width, height }, level) => {
  const { ratio: most } = LEVELS[level];
  // A phone has three pixels to a point and a small screen, so it gets them all.
  const finest = Math.sqrt(MOST_PIXELS / (width * height));
  return Math.min(devicePixelRatio || 1, level === FULL ? Math.max(most, Math.min(3, finest)) : most);
};
const ease = (x) => 1 - (1 - clamp(x)) ** 2;
/** Moves `it` towards `goal` as a spring that never swings over. True while it moves. */
const pull = (it, goal, stiff, step) => {
  const away = it.at - goal;
  const fade = Math.exp(-stiff * step);
  const push = (it.speed + stiff * away) * step;
  it.at = goal + (away + push) * fade;
  it.speed = (it.speed - stiff * push) * fade;
  if (Math.abs(it.at - goal) + Math.abs(it.speed) / stiff > 0.0004) return true;
  Object.assign(it, { at: goal, speed: 0 });
  return false;
};

/**
 * Turns scrolling, the pointer and time into frames.
 *
 * A scene is a section of the page and an element that says where its shape
 * stands. The page scrolls on its own; the dots only follow. When nothing has
 * moved for a while the loop stops and the device rests. `since` goes on with
 * the galaxy a visitor just came through, and without `opens` there is none.
 * `kinds` are the scenes of this page when it has only a few. Nothing is drawn
 * before `after`, since the first picture stops the browser for a moment.
 *
 * Null where the page has to do without it. When a device turns out to be too
 * slow for it later, `onFail` is called without an error.
 */
export const createStage = (canvas, { onState, onFirst, onFail, since = 0, opens = true, kinds, after } = {}) => {
  if (levelNow() === CALM) return null;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const touch = matchMedia('(pointer: coarse)').matches;
  const scenes = [];
  const tilt = [0, 0];
  // What the interactive scenes write and the renderer reads.
  const world = {
    joints: new Float32Array(66),
    bits: new Float32Array(66),
    cells: [22, 3, 1.5, 0.6],
    agents: [0.1, 0],
    odd: 0.16,
    tilt,
    nod: [0, 0],
    memory: { cells: new Uint8Array(704), changed: true },
  };
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, power: 0, movedAt: -1e9, holds: false };

  let request = 0;
  let running = false;
  let destroyed = false;
  let last = 0;
  let awakeUntil = 0;
  let onScreen = true;
  let arrivedAt = 0;
  let arriving = opens;
  let loaded = 0;
  let shown = COARSE;
  let here = KIND.sky;
  let time = since;
  let resting = false;
  let toldAt = 0;
  let held = Boolean(after);
  after?.then(() => {
    held = false;
  });
  let first = () => {
    first = () => {};
    onFirst?.();
  };
  const moves = new Set();
  let pokedAt = -1e9;
  let glad = false;

  // As large as it will be before there is a context. To change it later the
  // page would wait for the graphics card.
  const stands = canvas.getBoundingClientRect();
  if (stands.width) {
    const ratio = ratioOf(stands, levelNow());
    Object.assign(canvas, { width: Math.round(stands.width * ratio), height: Math.round(stands.height * ratio) });
  }

  // The browser may take the drawing context away and give it back later.
  const dots = createDots(canvas, () => {
    world.memory.changed = true;
    if (running) wake();
  }, kinds);
  if (!dots) {
    setLevel(CALM);
    return null;
  }
  if (dots.weak && levelNow() > LIGHT && slowFrom() > FULL) setLevel(LIGHT);

  const governor = createGovernor(
    levelNow(),
    (level, from) => {
      const change = () => setLevel(level, { from, keeps: true });
      if (level > CALM) {
        change();
        wake();
        return;
      }
      gaveUp = true;
      blend(() => {
        if (!destroyed) onFail?.();
        change();
      });
    },
    { slow: slowFrom(), most: navigator.connection?.saveData ? LIGHT : FULL }
  );
  let gaveUp = false;
  // What the governor wants is a wish. It comes true while the page scrolls,
  // or at once where everything is slow anyway.
  let used = governor.level;
  let fairFrom = Infinity;
  let scrolledAt = -1e9;
  const weight = { at: -1, speed: 0 };
  let lostFor = 0;

  // Numbers of the network. Fewer where there is less room.
  const pairsOf = () => (Math.min(innerWidth, innerHeight * 1.6) < 768 ? 48 : 64);
  const tell = (asleep) =>
    onState?.({
      dots: EXTRA + Math.round(shown),
      level: LEVELS[used].name,
      kind: here,
      asleep,
    });

  // What a reader changed in the code view, by scene.
  const edits = {};
  let opened = null;
  const room = { at: 0, speed: 0 };
  // A changed scene stays after the code is closed, and heals when the page moves on.
  let changed = null;
  const forget = () => {
    if (!changed) return;
    delete edits[changed.kind];
    dots.own();
    changed = null;
  };
  const heal = (step) => {
    if (!changed.closedAt || scrolledAt < changed.closedAt) return;
    const real = numbersOf(changed.kind);
    changed.healed = Math.min(1, changed.healed + step / HEAL_S);
    const k = smooth(changed.healed);
    real.forEach((value, i) => {
      changed.sent[i] = edits[changed.kind][i] + (value - edits[changed.kind][i]) * k;
    });
    if (changed.healed === 1) forget();
  };

  let sheet = 0;
  const layOut = async () => {
    if (destroyed || sheet === pairsOf()) return;
    sheet = pairsOf();
    const made = await sorted('sheetOf', sheet, SIDE);
    if (!destroyed) dots.picture(made, SHEET);
  };

  const place = (scene, view) => {
    const rect = scene.anchor.getBoundingClientRect();
    const box = scene.section.getBoundingClientRect();
    const way = Math.max(1, box.height - view.height);
    return {
      kind: scene.kind,
      at: scene.fit(rect, view),
      step: clamp((view.top - box.top) / way),
      layer: typeof scene.layer === 'function' ? scene.layer(view) : (scene.layer ?? 0),
    };
  };

  // `request` stays set while a frame is drawn, so a wake inside it cannot
  // start a second loop.
  const frame = (now) => {
    if (destroyed || gaveUp) return;
    try {
      if (held || !dots.ready()) {
        // A hidden tab doesn't count, and neither does a slow compiler.
        lostFor = dots.lost() ? lostFor + Math.min(now - (last || now), 100) : 0;
        last = now;
        if (lostFor > LOST_MS) throw new Error('dots: the drawing context did not come back');
        request = onScreen ? requestAnimationFrame(frame) : 0;
        return;
      }
      lostFor = 0;
    } catch (error) {
      // The next page would only fail again.
      gaveUp = true;
      onFail?.(error);
      setLevel(CALM);
      return;
    }
    const gap = last ? now - last : 16;
    last = now;
    const step = Math.min(gap, 50) / 1000;
    if (now - scrolledAt < 120 || governor.average > SEVERE_MS) used = governor.level;
    const view = canvas.getBoundingClientRect();
    const ratio = ratioOf(view, used);
    dots.resize(view.width, view.height, ratio);
    // A page that is being built says nothing about the device.
    if (now > fairFrom && used === governor.level) governor.frame(gap, now);
    if (gaveUp) return;

    let moving = false;
    for (const move of moves) moving = move(now, world, step) || moving;
    if (moving) awakeUntil = Math.max(awakeUntil, now + 600);

    // Which scene the page is at, as a number between two of them.
    let s = 0;
    for (let i = 1; i < scenes.length; i += 1) {
      const { section, mix: own } = scenes[i];
      s += own ? own() : clamp((view.height * 0.62 - section.getBoundingClientRect().top) / (view.height * 0.5));
    }
    // The dots have a weight. They follow the page as if a spring pulled them,
    // and come to rest a moment after it. A long jump shows only its last scene.
    if (weight.at < 0 || still.matches) weight.at = s;
    else {
      if (Math.abs(s - weight.at) > 1) weight.at = s - Math.sign(s - weight.at);
      if (pull(weight, s, SPRING, step)) awakeUntil = Math.max(awakeUntil, now + 300);
    }
    s = clamp(weight.at, 0, scenes.length - 1);
    const index = Math.min(Math.floor(s), scenes.length - 1);
    const from = scenes[index];
    const to = scenes[Math.min(index + 1, scenes.length - 1)];
    let mix = s - index;

    const box = { width: view.width, height: view.height, top: view.top };
    const whole = [view.width / 2, view.height / 2, Math.max(view.width, view.height) * 0.6, 1];
    // The galaxy is a formula, so it stands in until the photo has arrived.
    const set = (scene) => {
      const it = place(scene, box);
      return it.kind === KIND.cloud && !loaded ? { ...it, kind: KIND.sky, at: whole } : it;
    };
    let a = from && set(from);
    let b = to && set(to);

    if (loaded && !arrivedAt) arrivedAt = now;
    const arrive = still.matches || !opens ? 1 : ease((now - arrivedAt - (since ? SEEN_MS : WAIT_MS)) / ARRIVE_MS);
    if (arrive < 1) awakeUntil = Math.max(awakeUntil, now + 500);
    // Who scrolls on before the portrait is there sends its dots back into the
    // galaxy they come from. The finished portrait would appear in one frame.
    if (s >= 1 || (s >= 0.02 && b?.kind !== KIND.sky)) arriving = false;
    if (arriving && a) {
      if (arrive === 1 && s < 0.02) arriving = false;
      const galaxy = b.kind === KIND.sky ? whole.map((from, i) => from + (b.at[i] - from) * s) : whole;
      b = a;
      a = { kind: KIND.sky, at: galaxy, step: 0, layer: 0 };
      mix = Math.min(arrive, 1 - s);
    }
    if (still.matches) mix = Math.round(mix);
    // At rest there is one scene. Only then the code view can draw it.
    if (mix === 0) b = a;
    else if (mix === 1) a = b;
    if (a && b) here = mix < 0.5 ? a.kind : b.kind;

    if (changed) heal(step);

    // The code view covers a part of the screen, so the shapes move over.
    const goAside = opened === null ? 0 : 1;
    if (still.matches) Object.assign(room, { at: goAside, speed: 0 });
    else if (pull(room, goAside, ASIDE, step)) awakeUntil = Math.max(awakeUntil, now + 300);
    const aside = room.at;
    if (aside) {
      const wide = view.width > view.height; // as the panel stands, see Code.jsx
      [a, b].forEach((scene, i) => {
        if (!scene || (i && b === a)) return;
        const [x, y, size, light] = scene.at;
        const to = wide ? [view.width * 0.26, view.height * 0.5] : [view.width / 2, view.height * 0.28];
        const own = scene.kind === KIND.body ? [to[0], to[1] + view.height * (wide ? 0.36 : 0.22)] : to;
        const broad = BROAD.includes(scene.kind);
        const small = wide ? (broad ? 0.5 : 0.62) : 0.6;
        scene.at = [
          x + (own[0] - x) * aside,
          y + (own[1] - y) * aside,
          size * (1 + (small - 1) * aside),
          light + (1 - light) * aside,
        ];
      });
    }

    // A flight across the whole width stays quiet behind the words it passes.
    if (a && b && a !== b && (BROAD.includes(a.kind) || BROAD.includes(b.kind))) {
      const quiet = 1 - 0.6 * Math.sin(Math.PI * mix);
      [a, b].forEach((scene) => {
        const [x, y, size, light] = scene.at;
        scene.at = [x, y, size, light * quiet];
      });
    }

    // The finer dots join gradually, so their arrival is not a jump. Only the
    // portrait has to wait for them.
    const photo = a?.kind === KIND.cloud || b?.kind === KIND.cloud;
    const goal = photo ? loaded : ALL;
    shown += (goal - shown) * Math.min(1, step * 3);
    if (Math.abs(goal - shown) < 40) shown = goal;

    // Time slows down before the loop stops, so nothing freezes mid-move.
    const calm = still.matches ? 0 : clamp((awakeUntil - now) / 1800);
    time += step * calm;

    const follow = 1 - Math.exp(-step * 9);
    pointer.x += (pointer.tx - pointer.x) * follow;
    pointer.y += (pointer.ty - pointer.y) * follow;
    const pressed = !still.matches && !pointer.holds && now - pointer.movedAt < 1400 ? 1 : 0;
    pointer.power += (pressed - pointer.power) * (1 - Math.exp(-step * (pressed ? 8 : 2.2)));

    const sway = touch ? [Math.sin(time * 0.5) * 0.22, 0] : [0, 0];
    const target = still.matches
      ? [0, 0]
      : [
          sway[0] + (pointer.tx / view.width - 0.5) * (touch ? 0 : 0.62),
          (pointer.ty / view.height - 0.5) * (touch ? 0 : -0.22),
        ];
    const turn = 1 - Math.exp(-step * 3.2);
    tilt[0] += (target[0] - tilt[0]) * turn * (calm || 1);
    tilt[1] += (target[1] - tilt[1]) * turn * (calm || 1);

    // A scene may show the real thing once its shape has settled.
    for (const scene of scenes) {
      const there = scene === from && scene === to ? 1 : scene === from ? 1 - mix : scene === to ? mix : 0;
      if (scene.there !== there) {
        scene.there = there;
        scene.onThere?.(there);
      }
    }
    if (a?.kind === KIND.pairs || b?.kind === KIND.pairs) layOut();

    if (a && b) {
      dots.draw({
        from: a,
        to: b,
        mix,
        width: view.width,
        height: view.height,
        ratio,
        time,
        // Without light there are only the stars.
        count: a.at[3] > 0.004 || b.at[3] > 0.004 ? Math.round(shown) : 0,
        pointer: [pointer.x, pointer.y - view.top, Math.min(130, view.width * 0.16), pointer.power],
        scroll: scrollY / view.height,
        side: SIDE,
        pairs: pairsOf(),
        poke: Math.min((now - pokedAt) / 1000, glad ? 3 : 1e6),
        ...world,
      });
      first();
    }

    if (now - toldAt > 250) {
      toldAt = now;
      tell(false);
    }
    if (now < awakeUntil && onScreen && !resting) request = requestAnimationFrame(frame);
    else {
      request = 0;
      last = 0;
      tell(true);
    }
  };

  function wake(ms = LEVELS[used].awake) {
    if (destroyed || gaveUp || !onScreen || resting || document.hidden) return;
    awakeUntil = Math.max(awakeUntil, performance.now() + ms);
    if (!request) {
      last = 0;
      fairFrom = performance.now() + FAIR_MS;
      request = requestAnimationFrame(frame);
    }
  }

  const onPointer = (event) => {
    if (event.pointerType === 'touch') return;
    if (pointer.movedAt < 0) {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
    }
    pointer.tx = event.clientX;
    pointer.ty = event.clientY;
    pointer.movedAt = performance.now();
    // Where somebody aims at a square, the squares don't run away.
    pointer.holds = Boolean(event.target.closest?.('[data-still]'));
    wake();
  };
  const onMove = () => {
    scrolledAt = performance.now();
    wake(2500);
  };
  const onResize = () => {
    if (pointer.movedAt < 0) {
      pointer.tx = innerWidth / 2;
      pointer.ty = innerHeight / 2;
    }
    wake(2500);
  };
  const onVisible = () => wake();

  addEventListener('pointermove', onPointer, { passive: true });
  addEventListener('scroll', onMove, { passive: true });
  addEventListener('resize', onResize);
  document.addEventListener('visibilitychange', onVisible);
  still.addEventListener('change', onVisible);

  const watcher = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    if (onScreen) wake();
  });
  watcher.observe(canvas);

  // Each file refines the whole picture.
  const inParts = async (name, take) => {
    for (const [i, first] of PARTS.entries()) await take(`/dots/${name}-${i}.bin`, first);
  };

  // A weak network gets a few more chances before a shape is given up.
  const bytesOf = async (file, tries = 4) => {
    try {
      const response = await fetch(file);
      if (!response.ok) throw new Error(`${file} answered ${response.status}`);
      return new Uint8Array(await response.arrayBuffer());
    } catch (error) {
      if (tries < 2 || destroyed) throw error;
      const counts = !isOffline();
      await new Promise((done) => setTimeout(done, 5000 / tries));
      await backOnline();
      return bytesOf(file, counts ? tries - 1 : tries);
    }
  };

  const load = async () => {
    const take = async (file, first) => {
      const bytes = await bytesOf(file);
      if (destroyed) return;
      dots.add(bytes, first);
      loaded = first + bytes.length / 4;
      wake();
    };
    await inParts('portrait', take);
  };

  pointer.tx = innerWidth / 2;
  pointer.ty = innerHeight / 2;
  running = true;

  return {
    load,
    wake,
    /** Nothing is drawn while the page can't be seen. */
    rest(on) {
      resting = on;
      if (!on) wake();
    },
    total: ALL,
    /** Scenes are added in page order. `mix` replaces the scroll. Returns the function that removes it. */
    add(scene) {
      scenes.push(scene);
      scenes.sort((p, q) => p.order - q.order);
      if (scene.kind === KIND.pairs) layOut();
      wake();
      return () => {
        scenes.splice(scenes.indexOf(scene), 1);
        // Without its shape the real thing has to be there.
        scene.onThere?.(1);
      };
    },
    /** The section that shows a kind of scene. */
    sectionOf: (kind) => scenes.find((scene) => scene.kind === kind && scene.order > 0)?.section ?? scenes[0]?.section,
    /** Gives the dots a picture to build. */
    async picture(image, layer) {
      await image.decode();
      if (destroyed) return;
      const made = await sorted('sortPixels', ...pixelsOf(image, SIDE));
      if (destroyed) return;
      dots.picture(made, layer);
      wake();
    },
    /** The numbers in the code of a scene, for the code view. */
    code: {
      read: (kind) => (edits[kind] ?? numbersOf(kind)).slice(),
      open(kind) {
        opened = kind;
        if (changed?.kind === kind) {
          Object.assign(changed, { closedAt: 0, healed: 0 }).sent.set(this.read(kind));
        } else {
          forget();
          if (edits[kind]) this.warm();
        }
        wake();
      },
      /** Somebody comes near a number, so it has to be able to change. */
      warm() {
        if (opened === null || changed) return;
        changed = { kind: opened, sent: new Float32Array(SLOTS), closedAt: 0, healed: 0 };
        changed.sent.set(this.read(opened));
        dots.own(opened, sourceOf(opened), changed.sent);
        wake();
      },
      set(i, value) {
        if (opened === null) return;
        this.warm();
        edits[opened] ??= numbersOf(opened);
        edits[opened][i] = value;
        changed.sent[i] = value;
        wake();
      },
      reset() {
        if (opened === null) return;
        delete edits[opened];
        changed?.sent.set(numbersOf(opened));
        wake();
      },
      /** Takes over all numbers of a scene, for a link somebody sent. */
      take(kind, numbers) {
        edits[kind] = numbers.slice();
      },
      close() {
        opened = null;
        if (changed && !edits[changed.kind]) forget();
        else if (changed) changed.closedAt = performance.now();
        wake();
      },
    },
    /** `at` skips the burst and leaves the smile, `stay` keeps the smile. */
    poke({ at = 0, stay = false } = {}) {
      pokedAt = performance.now() - at * 1000;
      glad = stay;
      wake(8000);
    },
    /** The words of a letter, see KIND.letter. */
    letter(data) {
      dots.picture(data, 0);
      wake();
    },
    /** The robot of the ending. Loaded when the page comes near it. */
    async robot() {
      const layers = [0, 1].map(() => new Uint8Array(ALL * 4));
      const take = async (file, first) => {
        const bytes = await bytesOf(file);
        if (destroyed) return;
        for (let i = 0; i < bytes.length; i += 8) {
          layers[0].set(bytes.subarray(i, i + 4), first * 4 + i / 2);
          layers[1].set(bytes.subarray(i + 4, i + 8), first * 4 + i / 2);
        }
        layers.forEach((data, i) => dots.picture(data, ROBOT + i));
        wake();
      };
      await inParts('robot', take);
    },
    /** Called every frame with the world; returns whether it still moves. */
    animate(move) {
      moves.add(move);
      wake();
      return () => moves.delete(move);
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(request);
      watcher.disconnect();
      removeEventListener('pointermove', onPointer);
      removeEventListener('scroll', onMove);
      removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisible);
      still.removeEventListener('change', onVisible);
      dots.destroy();
    },
  };
};
