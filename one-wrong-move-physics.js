// Physics and levels for One Wrong Move. Nothing here touches the page.
// The world is 400 x 560. Balls sit in chutes above a funnel, and pulling a pin drops one.
const PinWorld = (() => {
  const RADIUS = 14;
  const STEP = 1 / 240;
  const GRAVITY = 900;

  /* Level format
     chutes: contents of each chute from the bottom up. Pins are numbered chute by chute, bottom first.
     path:   "ramps" (one zigzag route) or "flap" (a flap sends balls left, right, left...)
     crate, pit, fire: obstacles on the route to the chest
     start:  where the flap sends the first ball: "chest" or "yard"
     mirror: flips the picture left to right
     solution: the only winning order, as pin numbers starting from 0 */
  const LEVELS = [
    { name: "Easy Does It", chutes: [["gold"], ["bomb"]], path: "ramps",
      solution: [0],
      hints: ["Only one of these belongs in the chest.", "Pull pin 1. Leave the bomb alone."] },
    { name: "Playing With Fire", chutes: [["gold"], ["rock"], ["water"]], path: "ramps", fire: true,
      solution: [2, 0],
      hints: ["Gold can't pass through fire. What puts a fire out?", "Start with pin 3, the water."] },
    { name: "Mind the Gap", chutes: [["bomb"], ["rock"], ["gold"]], path: "ramps", pit: true, mirror: true,
      solution: [1, 2],
      hints: ["The button in the pit needs something heavy.", "Start with pin 2, the rock."] },
    { name: "Two Troubles", chutes: [["water"], ["gold"], ["rock"]], path: "ramps", pit: true, fire: true,
      solution: [2, 0, 1],
      hints: ["Follow the route from the top. Which obstacle comes first?", "Start with pin 3, the rock. The water would be lost in the pit."] },
    { name: "Special Delivery", chutes: [["gold"], ["water"], ["bomb"]], path: "ramps", crate: true, fire: true, mirror: true,
      solution: [2, 1, 0],
      hints: ["A bomb isn't always bad news. Something here needs blowing up.", "Start with pin 3, the bomb."] },
    { name: "Left, Right, Left", chutes: [["rock"], ["gold"], ["water"]], path: "flap", start: "chest", fire: true,
      solution: [2, 0, 1],
      hints: ["The flap turns after every ball. Every second ball lands in the yard.", "Start with pin 3, then find a ball you can afford to throw away."] },
    { name: "The Full Set", chutes: [["water"], ["bomb"], ["gold"], ["rock"]], path: "ramps", crate: true, pit: true, fire: true,
      solution: [1, 3, 0, 2],
      hints: ["Three obstacles, three helpers. Go from the top down.", "Start with pin 2. Nothing gets past the crate."] },
    { name: "Bad Neighbours", chutes: [["bomb", "gold"], ["rock"], ["water"]], path: "flap", start: "chest", fire: true, mirror: true,
      solution: [3, 0, 1],
      hints: ["The gold is sitting right above a bomb. The bomb has to leave first.", "Start with pin 4. Then send the bomb to the yard."] },
    { name: "Yard Work", chutes: [["water"], ["bomb", "gold"], ["rock"]], path: "flap", start: "yard", pit: true, fire: true,
      solution: [3, 0, 1, 2],
      hints: ["The button is in the yard this time, and the first ball goes there.", "Start with pin 4, the rock. Its button covers the gap on the other side."] },
    { name: "One Wrong Move", chutes: [["bomb", "gold"], ["rock"], ["bomb", "water"]], path: "flap", start: "chest", crate: true, pit: true, fire: true, mirror: true,
      solution: [3, 2, 4, 0, 1],
      hints: ["You have two bombs. One opens the crate, and the other must be thrown away. Look at what sits above each.", "Start with pin 4, the bomb under the water."] }
  ];

  const WALLS = [[4, 0, 4, 560], [396, 0, 396, 560], [0, 552, 400, 552]];
  const FUNNEL = [[4, 146, 176, 196], [396, 146, 224, 196]];

  function create(index) {
    const level = LEVELS[index];
    const flip = level.mirror ? (x) => 400 - x : (x) => x;
    const seg = (x1, y1, x2, y2) => [flip(x1), y1, flip(x2), y2];
    const flap = level.path === "flap";
    const world = {
      level, walls: [...WALLS, ...FUNNEL], balls: [], pins: [], events: [], effects: [],
      crate: null, pit: null, bridge: null, button: null, fire: null, spikes: null, chest: null, flap: null,
      result: null, reason: "", moving: false, time: 0, quiet: 0
    };

    // Chutes and pins
    const count = level.chutes.length;
    const gap = 372 / count;
    level.chutes.forEach((contents, chute) => {
      const x = 14 + gap * (chute + 0.5);
      world.walls.push([x - 22, 26, x - 22, 128], [x + 22, 26, x + 22, 128]);
      contents.forEach((kind, i) => {
        const y = 126 - i * 48;
        world.pins.push({ x, y, pulled: false, line: [x - 22, y, x + 22, y] });
        world.balls.push({ kind, x, y: y - RADIUS - 2.5, vx: 0, vy: 0, passed: false });
      });
    });

    if (!flap) {
      // Three ramps in a zigzag: crate, then pit, then fire
      world.walls.push(seg(110, 196, 110, 232), seg(110, 232, 334, 272));
      if (level.crate) world.crate = { x: flip(290), y: 246, size: 38 };
      if (level.pit) {
        world.walls.push(seg(394, 304, 236, 332), seg(190, 340, 66, 362), seg(236, 332, 236, 372), seg(190, 340, 190, 372), seg(236, 372, 190, 372));
        world.bridge = { line: seg(238, 332, 188, 340), on: false };
        world.button = { x: flip(213), y: 368, left: Math.min(flip(190), flip(236)), right: Math.max(flip(190), flip(236)), top: 344, bottom: 374 };
        world.pit = world.button;
      } else world.walls.push(seg(394, 304, 66, 362));
      world.walls.push(seg(4, 396, 250, 440));
      if (level.fire) world.fire = { x: flip(150), y: 408, w: 34, h: 44 };
      world.chest = { x: flip(312), y: 520, w: 84 };
      world.walls.push(seg(262, 480, 262, 552), seg(362, 480, 362, 552), seg(396, 452, 362, 480), seg(250, 440, 262, 480));
    } else {
      // Left of the divider is the way to the chest, right of it is the yard
      world.flap = { x: 200, y: 246, side: level.start === "chest" ? -1 : 1, mirror: level.mirror ? -1 : 1 };
      world.walls.push([200, 252, 200, 552]);
      world.walls.push(seg(200, 300, 62, 326));
      if (level.crate) world.crate = { x: flip(88), y: 302, size: 38 };
      if (level.pit) {
        world.walls.push(seg(4, 362, 60, 374), seg(108, 384, 142, 391), seg(108, 384, 108, 552));
        world.bridge = { line: seg(58, 373.5, 110, 384.5), on: false };
        world.pit = { left: Math.min(flip(6), flip(106)), right: Math.max(flip(6), flip(106)), top: 505, bottom: 552 };
        world.spikes = world.pit;
        world.button = { x: flip(298), y: 548, left: Math.min(flip(202), flip(394)), right: Math.max(flip(202), flip(394)), top: 520, bottom: 552 };
      } else world.walls.push(seg(4, 362, 142, 391), seg(108, 384, 108, 552));
      if (level.fire) world.fire = { x: flip(168), y: 432, w: 58, h: 44 };
      world.chest = { x: flip(154), y: 520, w: 84 };
    }
    return world;
  }

  function flapLine(flap) {
    // The upper end leans over the falling ball so that it slides to the chosen side
    const s = flap.side * flap.mirror;
    return [200 - s * 24, 222, 200 + s * 14, 256];
  }

  function lines(world) {
    const all = world.walls.slice();
    world.pins.forEach((pin) => { if (!pin.pulled) all.push(pin.line); });
    if (world.bridge && world.bridge.on) all.push(world.bridge.line);
    if (world.flap) all.push(flapLine(world.flap));
    if (world.crate) {
      const { x, y, size } = world.crate;
      const h = size / 2;
      all.push([x - h, y - h, x + h, y - h], [x + h, y - h, x + h, y + h], [x - h, y + h, x - h, y - h], [x - h, y + h, x + h, y + h]);
    }
    return all;
  }

  function finish(world, result, reason) {
    if (world.result) return;
    world.result = result;
    world.reason = reason;
  }

  function remove(world, ball, effect) {
    world.balls.splice(world.balls.indexOf(ball), 1);
    if (effect) world.effects.push({ type: effect, x: ball.x, y: ball.y });
  }

  function inside(ball, zone) {
    return ball.x > zone.left && ball.x < zone.right && ball.y > zone.top - RADIUS && ball.y < zone.bottom;
  }

  function touch(world) {
    for (const ball of world.balls.slice()) {
      if (!world.balls.includes(ball)) continue;
      const { crate, fire, button, spikes, chest } = world;

      if (crate && ball.kind === "bomb" && Math.abs(ball.x - crate.x) < crate.size / 2 + RADIUS + 3 && Math.abs(ball.y - crate.y) < crate.size / 2 + RADIUS + 3) {
        world.effects.push({ type: "boom", x: crate.x, y: crate.y });
        world.crate = null;
        world.events.push("crate");
        remove(world, ball, "boom");
        continue;
      }
      if (fire && Math.abs(ball.x - fire.x) < fire.w / 2 + 6 && Math.abs(ball.y - fire.y) < fire.h / 2 + 6) {
        if (ball.kind === "water") {
          world.fire = null;
          world.events.push("fire");
          remove(world, ball, "steam");
          continue;
        }
        if (ball.kind === "gold") finish(world, "lose", "The gold melted in the fire.");
        if (ball.kind === "bomb") { remove(world, ball, "boom"); finish(world, "lose", "The fire set off the bomb."); continue; }
      }
      if (button && inside(ball, button) && ball.y > button.bottom - RADIUS - 10) {
        if (ball.kind === "rock" && !world.bridge.on) {
          world.bridge.on = true;
          world.events.push("bridge");
        }
        if (ball.kind === "gold") finish(world, "lose", world.flap ? "The gold ended up in the yard." : "The gold fell into the pit.");
        if (ball.kind === "water") { remove(world, ball, "splash"); world.events.push("water-lost"); continue; }
        if (ball.kind === "bomb" && !world.flap) { remove(world, ball, "boom"); finish(world, "lose", "The bomb blew up in the pit."); continue; }
      }
      if (spikes && inside(ball, spikes)) {
        if (ball.kind === "gold") finish(world, "lose", "The gold fell through the gap.");
        remove(world, ball, ball.kind === "bomb" ? "boom" : "splash");
        world.events.push(ball.kind + "-lost");
        continue;
      }
      // Without a button in it, the yard is only a place for things you don't need
      if (world.flap && ball.passed && ball.side === 1 && ball.y > 515) {
        if (ball.kind === "gold") finish(world, "lose", "The gold ended up in the yard.");
        if (ball.kind === "water") { remove(world, ball, "splash"); world.events.push("water-lost"); continue; }
      }
      if (Math.abs(ball.x - chest.x) < chest.w / 2 && ball.y > chest.y - 4) {
        if (ball.kind === "gold") finish(world, "win", "");
        else {
          finish(world, "lose", { bomb: "The bomb landed in the chest.", rock: "The rock blocked the chest.", water: "The water flooded the chest." }[ball.kind]);
          if (ball.kind === "bomb") remove(world, ball, "boom");
        }
      }
    }

    // Balls touching each other
    for (let i = 0; i < world.balls.length; i++) {
      for (let j = i + 1; j < world.balls.length; j++) {
        const a = world.balls[i];
        const b = world.balls[j];
        if (Math.hypot(a.x - b.x, a.y - b.y) > RADIUS * 2 + 1) continue;
        const bomb = a.kind === "bomb" ? a : b.kind === "bomb" ? b : null;
        if (!bomb) continue;
        const other = bomb === a ? b : a;
        if (other.kind === "gold") { remove(world, bomb, "boom"); finish(world, "lose", "The bomb blew up the gold."); return; }
        if (other.kind === "water") { remove(world, bomb, "steam"); remove(world, other, null); world.events.push("water-lost", "bomb-lost"); return; }
        if (other.kind === "rock") { remove(world, bomb, "boom"); world.events.push("bomb-lost"); return; }
      }
    }
  }

  function step(world) {
    const solid = lines(world);
    world.time += STEP;
    for (const ball of world.balls) {
      ball.vy += GRAVITY * STEP;
      // Balls roll freely on ramps but slow down on the ground
      ball.vx *= ball.y > 500 ? 0.985 : 0.9995;
      ball.x += ball.vx * STEP;
      ball.y += ball.vy * STEP;
      for (const [x1, y1, x2, y2] of solid) {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const t = Math.max(0, Math.min(1, ((ball.x - x1) * dx + (ball.y - y1) * dy) / (dx * dx + dy * dy)));
        const nx = ball.x - (x1 + dx * t);
        const ny = ball.y - (y1 + dy * t);
        const d = Math.hypot(nx, ny);
        if (d >= RADIUS + 2.5 || d === 0) continue;
        const ux = nx / d;
        const uy = ny / d;
        ball.x += ux * (RADIUS + 2.5 - d);
        ball.y += uy * (RADIUS + 2.5 - d);
        const speed = ball.vx * ux + ball.vy * uy;
        if (speed < 0) {
          const bounce = speed < -60 ? 1.2 : 1;
          ball.vx -= bounce * speed * ux;
          ball.vy -= bounce * speed * uy;
        }
      }
      if (world.flap && !ball.passed && ball.y > 276) {
        ball.passed = true;
        ball.side = (ball.x < 200 ? -1 : 1) * world.flap.mirror;
        world.flap.side *= -1;
        world.events.push("flap");
      }
    }
    for (let i = 0; i < world.balls.length; i++) {
      for (let j = i + 1; j < world.balls.length; j++) {
        const a = world.balls[i];
        const b = world.balls[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d >= RADIUS * 2 || d === 0) continue;
        const push = (RADIUS * 2 - d) / 2;
        const ux = dx / d;
        const uy = dy / d;
        a.x -= ux * push; a.y -= uy * push;
        b.x += ux * push; b.y += uy * push;
        const speed = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
        if (speed < 0) {
          a.vx += speed * ux * 0.55; a.vy += speed * uy * 0.55;
          b.vx -= speed * ux * 0.55; b.vy -= speed * uy * 0.55;
        }
      }
    }
    touch(world);
    // Quiet means no ball has moved more than 2 units from where it was last noted
    let busy = false;
    for (const ball of world.balls) {
      if (ball.restX !== undefined && Math.hypot(ball.x - ball.restX, ball.y - ball.restY) < 2) continue;
      ball.restX = ball.x;
      ball.restY = ball.y;
      busy = true;
    }
    world.quiet = busy ? 0 : world.quiet + STEP;
    // Nothing should roll for longer than this, but the player must never be stuck waiting
    world.moving = world.quiet < 0.35 && world.time < 9;
  }

  function pull(world, index) {
    const pin = world.pins[index];
    if (!pin || pin.pulled || world.moving || world.result) return false;
    pin.pulled = true;
    world.moving = true;
    world.quiet = 0;
    world.time = 0;
    return true;
  }

  return { LEVELS, RADIUS, STEP, create, pull, step, flapLine };
})();
