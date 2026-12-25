// Artwork for Hidden Secrets: the objects to find and the scenes they hide in, all drawn as SVG.
const SecretArt = (() => {
  // Each object is drawn around 0,0 and is about 44 units wide.
  const THINGS = {
    key: ["Key", '<g fill="none" stroke="#d99a1c" stroke-width="6" stroke-linecap="round"><circle cx="-11" cy="0" r="8"/><path d="M-3 0H19M11 0v8M18 0v7"/></g>'],
    ring: ["Ring", '<circle cy="5" r="12" fill="none" stroke="#e0a526" stroke-width="5"/><path d="M-9-15h18l5 6L0 1-14-9z" fill="#6fd3ee"/><path d="M-9-15L0 1 9-15z" fill="#b5ecfa"/>'],
    teacup: ["Teacup", '<path d="M-16-9h27v9q0 13-13 13t-14-13z" fill="#fff"/><path d="M-16-9h27v5h-27z" fill="#ec8fb5"/><path d="M11-6q11 0 9 7t-11 6" fill="none" stroke="#fff" stroke-width="4"/><ellipse cx="-2" cy="16" rx="18" ry="3.500" fill="#ec8fb5"/>'],
    umbrella: ["Umbrella", '<path d="M-21 0Q-18-20 0-20T21 0q-5-5-10 0-6-5-11 0-6-5-11 0-5-5-10 0z" fill="#e4577f"/><path d="M-11 0Q-9-15 0-20 9-15 11 0 5-5 0 0-6-5-11 0z" fill="#ffc2d6"/><path d="M0 0v15q0 6 6 6t6-5" fill="none" stroke="#7a4a33" stroke-width="3.500" stroke-linecap="round"/>'],
    mushroom: ["Mushroom", '<path d="M-7 0h14l3 18h-20z" fill="#fff1dc"/><path d="M-20 2Q-18-18 0-18T20 2q-20 5-40 0z" fill="#e5484d"/><g fill="#fff"><circle cx="-9" cy="-6" r="4"/><circle cx="4" cy="-11" r="4"/><circle cx="12" cy="-3" r="3"/></g>'],
    star: ["Star", '<path d="M0-20L6-7 20-6 9 4l4 15L0 11l-13 8 4-15L-20-6-6-7z" fill="#ffd23f" stroke="#e8a21a" stroke-width="3" stroke-linejoin="round"/>'],
    heart: ["Heart", '<path d="M0 17C-14 7-20 0-18-9-15-18-4-17 0-9 4-17 15-18 18-9 20 0 14 7 0 17z" fill="#ef4470"/><path d="M-12-9q3-5 7-2" fill="none" stroke="#ffc2d6" stroke-width="3" stroke-linecap="round"/>'],
    feather: ["Feather", '<path d="M-16 17Q-18-6 14-20 20 4-9 13z" fill="#4fa8d8"/><path d="M-18 21L10-14" stroke="#e8f6ff" stroke-width="2.500" stroke-linecap="round"/><path d="M-6 6l12-1M0-2l11-2" stroke="#e8f6ff" stroke-width="1.500"/>'],
    spoon: ["Spoon", '<g stroke="#aab3c5" stroke-linecap="round"><path d="M0 0L14 17" stroke-width="5"/></g><ellipse cx="-8" cy="-9" rx="9" ry="12" transform="rotate(-38 -8 -9)" fill="#aab3c5"/><ellipse cx="-9" cy="-10" rx="5" ry="8" transform="rotate(-38 -9 -10)" fill="#e3e8f1"/>'],
    bell: ["Bell", '<path d="M-16 11q5-5 5-15 0-13 11-13T11-4q0 10 5 15z" fill="#f2b431"/><path d="M-7-5q0-7 5-8" fill="none" stroke="#ffe9a8" stroke-width="3" stroke-linecap="round"/><circle cy="15" r="4.500" fill="#c98613"/><circle cy="-18" r="3" fill="#c98613"/>'],
    candle: ["Candle", '<path d="M-7-4H7v22H-7z" fill="#f6e3c5"/><path d="M-7-4H7v5q-3 4-6 0-3 6-8 1z" fill="#fff8ec"/><path d="M0-22q8 10 0 16-8-6 0-16z" fill="#ff9a3d"/><path d="M0-15q3 5 0 8-3-3 0-8z" fill="#ffe08a"/>'],
    crown: ["Crown", '<path d="M-19 13L-20-11-9-1 0-17 9-1 20-11 19 13z" fill="#f5b52e"/><path d="M-19 9h38v6h-38z" fill="#d98f16"/><circle cy="4" r="3.500" fill="#e4577f"/><circle cx="-11" cy="5" r="2.500" fill="#4fa8d8"/><circle cx="11" cy="5" r="2.500" fill="#4fa8d8"/>'],
    plane: ["Paper plane", '<path d="M-20 2L20-16 6 17-2 5z" fill="#fff"/><path d="M-2 5L20-16-20 2z" fill="#dfe5f2"/><path d="M-2 5l1 12 7-7z" fill="#b3bdd1"/>'],
    lollipop: ["Lollipop", '<path d="M3 4l9 17" stroke="#fff" stroke-width="4" stroke-linecap="round"/><circle cx="-2" cy="-7" r="14" fill="#f37ba7"/><path d="M-2-7m-9 0a9 9 0 0 1 18 0 6 6 0 0 1-12 0 3 3 0 0 1 6 0" fill="none" stroke="#fff" stroke-width="3"/>'],
    pencil: ["Pencil", '<g transform="rotate(40)"><path d="M-4.500-14h9v26h-9z" fill="#ffc53d"/><path d="M-1.500-14h3v26h-3z" fill="#f0a51e"/><path d="M-4.500 12h9L0 22z" fill="#f6dcb8"/><path d="M-1.700 18h3.400L0 22z" fill="#3b3350"/><path d="M-4.500-20h9v6h-9z" fill="#ef7d9f"/></g>'],
    butterfly: ["Butterfly", '<g fill="#a36be0"><ellipse cx="-10" cy="-7" rx="10" ry="9"/><ellipse cx="10" cy="-7" rx="10" ry="9"/><ellipse cx="-7" cy="8" rx="7" ry="7"/><ellipse cx="7" cy="8" rx="7" ry="7"/></g><g fill="#ffd9ec"><circle cx="-11" cy="-7" r="4"/><circle cx="11" cy="-7" r="4"/></g><path d="M0-11v24" stroke="#4b3560" stroke-width="4" stroke-linecap="round"/>'],
    clock: ["Clock", '<circle r="18" fill="#c2684a"/><circle r="13" fill="#fff8ec"/><path d="M0-8V0l6 4" fill="none" stroke="#4b3560" stroke-width="3" stroke-linecap="round"/><path d="M-13-16l-5-4M13-16l5-4" stroke="#c2684a" stroke-width="5" stroke-linecap="round"/>'],
    balloon: ["Balloon", '<ellipse cy="-6" rx="13" ry="16" fill="#5db56e"/><ellipse cx="-5" cy="-11" rx="3" ry="5" fill="#c4eecb"/><path d="M-3 9h6L0 5z" fill="#3f8f50"/><path d="M0 9q5 6 0 12" fill="none" stroke="#6b5a78" stroke-width="2"/>'],
    button: ["Button", '<circle r="15" fill="#e87a4e"/><circle r="10" fill="none" stroke="#fbd0bb" stroke-width="2.500"/><g fill="#7d3215"><circle cx="-3.500" cy="-3.500" r="2"/><circle cx="3.500" cy="-3.500" r="2"/><circle cx="-3.500" cy="3.500" r="2"/><circle cx="3.500" cy="3.500" r="2"/></g>'],
    dice: ["Dice", '<rect x="-14" y="-14" width="28" height="28" rx="6" fill="#fff" stroke="#c9bdd6" stroke-width="2"/><g fill="#e4577f"><circle cx="-7" cy="-7" r="3"/><circle cx="7" cy="7" r="3"/><circle r="3"/><circle cx="7" cy="-7" r="3"/><circle cx="-7" cy="7" r="3"/></g>']
  };

  // The same seed always draws the same scene, so leaves and books don't jump around.
  function random(seed) {
    return () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
  }

  const times = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join("");
  const pick = (r, list) => list[Math.floor(r() * list.length)];
  const circle = (x, y, r, fill, more = "") => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${fill}" ${more}/>`;
  const rect = (x, y, w, h, fill, rx = 0) => `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${rx}" fill="${fill}"/>`;
  const path = (d, fill) => `<path d="${d}" fill="${fill}"/>`;
  const stroke = (d, colour, width) => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round"/>`;
  const gradient = (id, top, bottom) => `<defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient></defs><rect width="800" height="600" fill="url(#${id})"/>`;

  function flower(x, y, size, colour) {
    return times(5, (i) => circle(x + Math.cos(i * 1.257) * size, y + Math.sin(i * 1.257) * size, size * 0.78, colour)) + circle(x, y, size * 0.6, "#ffe08a");
  }

  function leaves(r, x, y, w, h, n, colours, size = 24) {
    return times(n, () => {
      const angle = r() * Math.PI * 2;
      const reach = Math.sqrt(r());
      return circle(x + Math.cos(angle) * reach * w, y + Math.sin(angle) * reach * h, size * (0.6 + r() * 0.6), pick(r, colours));
    });
  }

  function pine(x, y, h, dark, snow) {
    return rect(x - 6, y - 12, 12, 20, "#7a5340") + times(3, (i) => {
      const w = h * (0.42 - i * 0.09);
      const base = y - 8 - i * h * 0.27;
      return path(`M${x - w} ${base}L${x} ${base - h * 0.42}L${x + w} ${base}Q${x} ${base + 14} ${x - w} ${base}z`, dark) +
        (snow ? path(`M${x - w * 0.5} ${base - h * 0.21}L${x} ${base - h * 0.42}L${x + w * 0.5} ${base - h * 0.21}q${-w * 0.25} 12 ${-w * 0.5} 0t${-w * 0.5} 0z`, "#f4f9ff") : "");
    });
  }

  function garden() {
    const r = random(11);
    const greens = ["#5fb56b", "#4c9f5e", "#78c97c", "#8ed68c"];
    const petals = ["#f48fb5", "#fff", "#b48ae8", "#ff9f7a", "#f7c948", "#e4577f"];
    const back = gradient("g1", "#aee3ff", "#f3fbe6") +
      circle(690, 80, 42, "#ffe58a") +
      times(3, (i) => leaves(r, 130 + i * 230, 70 + (i % 2) * 40, 60, 14, 9, ["#fff", "#f6fbff"], 24)) +
      path("M0 290Q140 190 330 270T800 230V600H0z", "#a8dd9b") + path("M0 340Q240 270 480 330T800 310V600H0z", "#8ccf86") +
      // Cottage
      rect(470, 210, 180, 140, "#fff3df") + path("M450 215L560 125 670 215z", "#d96f6f") + times(6, (i) => stroke(`M${470 + i * 32} 212l${(560 - 470 - i * 32) * 0.5} -44`, "#c25a5e", 4)) +
      rect(600, 135, 26, 50, "#b98468") + rect(538, 268, 44, 82, "#9c6b4e", 20) + circle(574, 312, 3, "#ffd766") +
      times(2, (i) => rect(486 + i * 112, 240, 38, 38, "#9fd8ef", 5) + stroke(`M${505 + i * 112} 240v38M${486 + i * 112} 259h38`, "#fff", 4)) +
      times(22, () => circle(474 + r() * 172, 335 + r() * 18, 8 + r() * 7, pick(r, greens))) +
      // Fence and path
      times(15, (i) => path(`M${i * 32 - 6} 400v-58l9-11 9 11v58z`, "#fffaf2")) + rect(0, 352, 462, 7, "#f1e5d8") + rect(0, 378, 462, 7, "#f1e5d8") +
      path("M548 350Q520 430 400 480T300 600H500Q520 500 590 440T584 350z", "#efdcb8") + times(26, () => circle(400 + r() * 110, 470 + r() * 120, 5 + r() * 6, pick(r, ["#e2c99b", "#d8bd8e", "#f8ebd0"]))) +
      // Pond
      `<ellipse cx="685" cy="500" rx="105" ry="52" fill="#6cc3e0"/><ellipse cx="685" cy="494" rx="92" ry="42" fill="#92dbf0"/>` + times(4, (i) => `<ellipse cx="${630 + i * 36}" cy="${480 + (i % 2) * 30}" rx="16" ry="8" fill="#55ad63"/>`) + flower(666, 508, 7, "#f9b9d2") +
      times(18, (i) => `<ellipse cx="${(685 + Math.cos(i * 0.35) * 108).toFixed(0)}" cy="${(502 + Math.sin(i * 0.35) * 54).toFixed(0)}" rx="13" ry="9" fill="${pick(r, ["#b9b3c4", "#cfcad8", "#a39cb1"])}"/>`) +
      // Tree
      path("M128 440Q150 330 130 230l42-6Q170 340 206 440z", "#93654a") + leaves(r, 150, 165, 125, 95, 60, greens, 34) + times(16, () => circle(60 + r() * 185, 95 + r() * 140, 7, "#e5484d")) +
      times(90, () => stroke(`M${(r() * 800).toFixed(0)} ${(410 + r() * 180).toFixed(0)}q3 -12 6 -14`, pick(r, ["#5fb56b", "#6dbf72"]), 3));
    const front = times(46, () => {
      const x = r() * 290;
      const y = 450 + r() * 140;
      return stroke(`M${x.toFixed(0)} ${y.toFixed(0)}v18`, "#4c9f5e", 3) + flower(x, y, 6 + r() * 4, pick(r, petals));
    }) + leaves(r, 780, 400, 60, 40, 16, greens, 20) + times(12, () => flower(735 + r() * 65, 375 + r() * 50, 5, pick(r, petals)));
    return { back, front, slots: [[70, 150], [214, 190], [150, 95], [326, 60], [505, 150], [613, 330], [300, 366], [60, 368], [452, 505], [690, 470], [100, 505], [225, 540], [770, 330], [390, 415], [590, 565], [420, 292]] };
  }

  function library() {
    const r = random(29);
    const covers = ["#c9566b", "#5a7fc0", "#e0a03a", "#5b9f77", "#9266b5", "#d9826a", "#efe0c4", "#417f8f"];
    const shelf = (x, y, w) => {
      let at = x;
      let books = "";
      while (at < x + w - 16) {
        const wide = 10 + r() * 13;
        const tall = 46 + r() * 26;
        const colour = pick(r, covers);
        books += rect(at, y - tall, wide, tall, colour, 2) + rect(at + 2, y - tall + 9, wide - 4, 4, "#fff6dc");
        at += wide + 1 + (r() < 0.12 ? 26 : 0);
      }
      return books + rect(x - 6, y, w + 12, 9, "#8d5c43");
    };
    const back = gradient("g2", "#f4d9c9", "#e9c4b8") + times(20, (i) => rect(i * 40, 0, 18, 430, "#ffffff2e")) +
      rect(0, 430, 800, 170, "#b98263") + times(9, (i) => stroke(`M${i * 100 - 40} 600L${i * 78 + 88} 430`, "#a26f52", 3)) +
      rect(20, 26, 330, 410, "#a8714f", 8) + rect(32, 38, 306, 392, "#6f4636") + times(4, (i) => shelf(38, 122 + i * 96, 294)) +
      // Window
      rect(392, 50, 170, 190, "#fff8ee", 8) + rect(404, 62, 146, 166, "#8ec9ee") + circle(505, 100, 20, "#fff3b8") + leaves(r, 440, 215, 50, 20, 12, ["#76bd82", "#5da56c"], 16) + rect(473, 62, 8, 166, "#fff8ee") + rect(404, 140, 146, 8, "#fff8ee") +
      path("M380 40q44 90 0 215h34q22-110 0-215zM574 40q-44 90 0 215h-34q-22-110 0-215z", "#d8688d") + rect(366, 34, 222, 10, "#8d5c43", 5) +
      // Fireplace
      rect(612, 200, 176, 236, "#cf8f78") + times(9, (row) => times(5, (i) => rect(616 + i * 35 - (row % 2) * 10, 226 + row * 23, 30, 18, pick(r, ["#bf7a64", "#d69c85", "#c58570"]), 3))) +
      rect(600, 190, 200, 18, "#8d5c43", 4) + rect(650, 300, 104, 136, "#40292f", 40) + path("M672 432q-6-46 16-66 4 18 14 26 2-32 18-48 4 28 16 40 8 22-2 48z", "#ff8a3d") + path("M688 432q0-24 14-38 12 14 14 38z", "#ffd766") + rect(664, 424, 76, 11, "#7a4a33", 5) +
      rect(630, 40, 130, 96, "#e0a526", 4) + rect(640, 50, 110, 76, "#a9dcc6") + path("M640 126l34-44 24 26 20-18 32 36z", "#5b9f77") +
      times(3, (i) => rect(620 + i * 58, 152 + (i % 2) * 8, 20, 38 - (i % 2) * 8, covers[i], 4)) +
      // Rug, chair, table and lamp
      `<ellipse cx="410" cy="530" rx="270" ry="58" fill="#8f6bb0"/><ellipse cx="410" cy="530" rx="232" ry="46" fill="#c7a3dd"/><ellipse cx="410" cy="530" rx="170" ry="32" fill="#8f6bb0"/>` + times(26, (i) => circle(410 + Math.cos(i * 0.242) * 250, 530 + Math.sin(i * 0.242) * 52, 5, "#ffe08a")) +
      rect(396, 300, 150, 150, "#4f8f8b", 34) + rect(378, 372, 44, 118, "#3f7a77", 20) + rect(520, 372, 44, 118, "#3f7a77", 20) + rect(412, 408, 118, 60, "#6bb0aa", 14) + rect(440, 344, 62, 62, "#f2b8cb", 14) + stroke("M452 356l38 38M490 356l-38 38", "#d8688d", 4) +
      rect(588, 456, 96, 12, "#8d5c43", 5) + rect(630, 466, 12, 74, "#8d5c43") +
      times(4, (i) => rect(602 + (i % 2) * 5, 444 - i * 12, 62, 11, covers[(i * 3) % 8], 2)) +
      times(5, (i) => rect(58 + (i % 3) * 5, 560 - i * 17, 104, 16, covers[(i * 5 + 1) % 8], 3) + rect(148, 563 - i * 17, 10, 10, "#fff6dc")) +
      rect(200, 520, 74, 60, "#c98a5a", 8) + times(4, (i) => stroke(`M200 ${532 + i * 13}h74`, "#a86c42", 3));
    const front = leaves(r, 237, 500, 40, 26, 22, ["#5b9f77", "#76bd82", "#4b8a66"], 15) + path("M708 600v-60h70v60z", "#d9826a") + leaves(r, 743, 515, 48, 34, 26, ["#5b9f77", "#8ccf9a", "#4b8a66"], 16);
    return { back, front, slots: [[96, 96], [252, 190], [150, 288], [300, 384], [470, 205], [398, 160], [694, 86], [775, 176], [640, 385], [470, 440], [544, 356], [636, 500], [330, 540], [500, 556], [180, 470], [100, 452], [236, 565]] };
  }

  function reef() {
    const r = random(47);
    const corals = ["#f27a8f", "#ffa45c", "#c77be0", "#ffcf5c", "#ef5f9a"];
    const branch = (x, y, length, angle, depth, colour) => {
      const x2 = x + Math.cos(angle) * length;
      const y2 = y + Math.sin(angle) * length;
      const here = stroke(`M${x.toFixed(0)} ${y.toFixed(0)}L${x2.toFixed(0)} ${y2.toFixed(0)}`, colour, 4 + depth * 4);
      return depth ? here + branch(x2, y2, length * 0.75, angle - 0.45, depth - 1, colour) + branch(x2, y2, length * 0.75, angle + 0.45, depth - 1, colour) : here;
    };
    const weed = (x, y, h, colour) => stroke(`M${x} ${y}q-18 ${-h * 0.25} 0 ${-h * 0.5}t0 ${-h * 0.5}`, colour, 11);
    const fish = (x, y, size, colour, way) => `<g transform="translate(${x} ${y}) scale(${size * way} ${size})">${path("M-24 0Q0-24 26 0 0 24-24 0z", colour)}${path("M-20 0l-18-14v28z", colour)}${rect(-4, -13, 6, 26, "#ffffffb0", 3)}${circle(14, -3, 3.5, "#2b2560")}</g>`;
    const back = gradient("g3", "#7fdcf0", "#2f79b8") + times(5, (i) => path(`M${60 + i * 170} 0h60l${-90 + i * 30} 460h-90z`, "#ffffff1c")) +
      path("M0 380Q90 250 190 330T400 300 600 340 800 260V600H0z", "#2c6ea6") + path("M0 450Q200 360 400 430T800 390V600H0z", "#4b8fb8") +
      // Shipwreck
      `<g transform="rotate(-9 560 330)">` + path("M400 290H740Q726 420 640 430H470Q414 400 400 290z", "#8a5a44") + times(4, (i) => stroke(`M${410 + i * 9} ${312 + i * 28}H${730 - i * 17}`, "#6f4535", 5)) + rect(560, 110, 14, 180, "#6f4535") + path("M578 125q80 50 60 130l-60 8z", "#efe0c4") + path("M604 180q10 24 2 50l-26 2v-60z", "#d9c6a2") + times(4, (i) => circle(470 + i * 60, 352, 14, "#4a2e28") + circle(470 + i * 60, 352, 9, "#7fc3dd")) + `</g>` +
      path("M0 490Q180 440 400 490T800 470V600H0z", "#f2d9a2") + times(90, () => circle(r() * 800, 505 + r() * 92, 2 + r() * 3, pick(r, ["#e3c384", "#fbeccb", "#d6b274"]))) +
      times(6, (i) => `<ellipse cx="${40 + i * 24}" cy="${500 + (i % 2) * 18}" rx="42" ry="30" fill="${pick(r, ["#7c86a8", "#69739a", "#8f98b8"])}"/>`) +
      branch(110, 480, 48, -1.57, 3, corals[0]) + branch(250, 510, 36, -1.45, 3, corals[2]) + branch(720, 500, 44, -1.65, 3, corals[1]) + branch(360, 500, 24, -1.6, 2, corals[3]) +
      fish(200, 130, 1.1, "#ffa45c", 1) + fish(330, 210, 0.8, "#ffcf5c", -1) + fish(700, 90, 1.2, "#ef5f9a", -1) + fish(80, 240, 0.8, "#b9f0d8", 1) + times(9, () => fish(380 + r() * 130, 50 + r() * 70, 0.36, "#fff3b8", 1)) +
      // Treasure chest
      rect(452, 500, 112, 60, "#a8683f", 6) + path("M446 502q8-46 62-46t62 46z", "#c98552") + rect(500, 456, 16, 104, "#ffd766") + times(16, () => circle(462 + r() * 92, 497 + r() * 9, 7, pick(r, ["#ffd23f", "#f0b429"]))) +
      times(12, (i) => circle(620 + (i % 4) * 34, 562 + Math.floor(i / 4) * 12, 8, pick(r, corals)));
    const front = times(7, (i) => weed(20 + i * 19, 600, 120 + r() * 90, pick(r, ["#3fae7f", "#2f9470", "#62c795"]))) + times(5, (i) => weed(700 + i * 23, 600, 100 + r() * 80, pick(r, ["#3fae7f", "#2f9470", "#62c795"]))) + times(5, (i) => weed(310 + i * 16, 600, 60 + r() * 40, "#4bb98a")) +
      times(34, () => circle(r() * 800, r() * 470, 3 + r() * 8, "#ffffff40", 'stroke="#ffffff90" stroke-width="1.500"'));
    return { back, front, slots: [[74, 420], [176, 392], [262, 440], [140, 70], [440, 170], [620, 215], [520, 335], [672, 372], [735, 430], [600, 470], [410, 545], [508, 478], [210, 560], [90, 548], [660, 540], [300, 290], [772, 200]] };
  }

  function village() {
    const r = random(83);
    const house = (x, y, w, h, wall, roof) => rect(x, y, w, h, wall) + path(`M${x - 16} ${y + 4}L${x + w / 2} ${y - h * 0.62}L${x + w + 16} ${y + 4}z`, roof) + path(`M${x - 18} ${y + 6}L${x + w / 2} ${y - h * 0.68}L${x + w + 18} ${y + 6}q-14 12-26 0L${x + w / 2} ${y - h * 0.42}L${x + 8} ${y + 6}q-12 12-26 0z`, "#f7fbff") +
      times(4, (i) => rect(x + 14 + (i % 2) * (w - 58), y + 18 + Math.floor(i / 2) * 44, 30, 30, "#ffd766", 4) + stroke(`M${x + 29 + (i % 2) * (w - 58)} ${y + 18 + Math.floor(i / 2) * 44}v30`, wall, 3)) + rect(x + w / 2 - 14, y + h - 52, 28, 52, "#7a4a4a", 12) + circle(x + w / 2, y + h - 62, 9, "#4c9f5e") + circle(x + w / 2, y + h - 62, 4, "#e5484d");
    const present = (x, y, s, colour, ribbon) => rect(x, y - s, s, s, colour, 4) + rect(x + s * 0.4, y - s, s * 0.2, s, ribbon) + rect(x, y - s * 0.62, s, s * 0.18, ribbon) + circle(x + s * 0.38, y - s - 4, 6, ribbon) + circle(x + s * 0.62, y - s - 4, 6, ribbon);
    const back = gradient("g4", "#3b3a7c", "#c09bd6") + times(60, () => circle(r() * 800, r() * 230, 1 + r() * 2, "#fff")) + circle(120, 86, 40, "#fff6d8") + circle(106, 78, 34, "#565397") +
      path("M0 300L120 170 230 270 370 140 520 280 660 160 800 290V600H0z", "#8d7fc4") + path("M370 140l-46 44 26-6 20 16 22-14 28 8zM120 170l-36 40 24-6 18 12 20-10z M660 160l-44 38 26-4 20 14 24-14 22 6z", "#fff") +
      path("M0 350Q200 290 420 340T800 320V600H0z", "#dfe9fb") + times(7, (i) => pine(30 + i * 122, 356, 96, i % 2 ? "#3d7a72" : "#4a8a7c", true)) +
      house(92, 300, 130, 120, "#d9826a", "#8f4a5c") + house(330, 270, 150, 140, "#7fa9d8", "#4d5c96") + house(590, 296, 134, 122, "#e7b25a", "#94603c") +
      path("M0 430Q240 390 460 430T800 410V600H0z", "#f6faff") + path("M330 410h90q40 90 190 190H300q90-110 30-190z", "#dbe6f7") +
      stroke("M20 250Q220 330 405 175T780 250", "#4a4380", 3) + times(24, (i) => { const t = i / 23; const x = 20 + t * 760; const y = 262 + Math.sin(t * 6.6 + 0.2) * 34 - (t > 0.35 && t < 0.65 ? 34 : 0); return circle(x, y, 6, pick(r, ["#ff8a8a", "#ffe08a", "#8fe3c0", "#9fc7ff"])); }) +
      // Decorated tree
      pine(270, 520, 210, "#2f7d62", false) + times(30, () => { const t = r(); return circle(270 + (r() - 0.5) * 140 * (1 - t), 505 - t * 165, 6, pick(r, ["#ffd23f", "#ef4470", "#7fc3f0", "#fff"])); }) + path("M270 318l6 13 14 1-11 9 4 14-13-8-13 8 4-14-11-9 14-1z", "#ffe08a") +
      present(200, 545, 44, "#ef7d9f", "#fff") + present(252, 556, 52, "#6cb8d8", "#ffe08a") + present(312, 545, 36, "#8d6bc4", "#ffd0e0") +
      // Snowman
      circle(560, 520, 50, "#fff") + circle(560, 446, 36, "#fff") + circle(560, 392, 26, "#fff") + times(3, (i) => circle(560, 436 + i * 26, 4, "#3b3350")) + circle(551, 387, 3.5, "#3b3350") + circle(569, 387, 3.5, "#3b3350") + path("M560 394l26 6-26 5z", "#ff8a3d") + rect(536, 412, 48, 12, "#e4577f", 6) + rect(572, 416, 12, 34, "#e4577f", 5) + rect(530, 362, 60, 8, "#3b3350", 4) + rect(542, 326, 36, 38, "#3b3350", 4) + rect(542, 352, 36, 7, "#e4577f") + stroke("M526 440l-42-26M594 440l42-24M492 420l-6-14", "#7a5340", 5) +
      // Lamp and sledge
      rect(716, 380, 9, 170, "#4a4370") + circle(720, 366, 40, "#ffe9a055") + rect(704, 346, 33, 38, "#ffe08a", 6) + path("M698 348h45l-22-18z", "#4a4370") +
      rect(60, 516, 100, 11, "#c2684a", 5) + stroke("M50 544h104q18 0 18-18", "#7a4a33", 6) + stroke("M80 526v16M136 526v16", "#7a4a33", 6);
    const front = times(6, (i) => `<ellipse cx="${i * 165}" cy="608" rx="105" ry="32" fill="#fff"/>`) + pine(770, 606, 160, "#3d7a72", true) + times(90, () => circle(r() * 800, r() * 600, 1.5 + r() * 3, "#ffffffd0"));
    return { back, front, slots: [[158, 250], [120, 360], [406, 230], [440, 380], [660, 262], [690, 392], [268, 412], [308, 476], [226, 528], [560, 344], [590, 512], [476, 545], [110, 500], [650, 560], [400, 480], [744, 480], [510, 90], [40, 440]] };
  }

  function market() {
    const r = random(131);
    const goods = ["#f0605f", "#ffa63d", "#ffd23f", "#7cc46a", "#b06fd0", "#f58db0"];
    const stall = (x, y, w, a, b) => rect(x, y, w, 150, "#6b4659") + rect(x + 8, y - 130, 9, 140, "#a8714f") + rect(x + w - 17, y - 130, 9, 140, "#a8714f") + rect(x + 17, y - 100, w - 34, 104, "#4d3557") +
      times(2, (row) => rect(x + 17, y - 62 + row * 34, w - 34, 6, "#a8714f") + times(Math.floor((w - 40) / 21), (i) => { const c = pick(r, goods); return r() < 0.5 ? circle(x + 30 + i * 21, y - 71 + row * 34, 9, c) : rect(x + 22 + i * 21, y - 82 + row * 34, 15, 20, c, 4); })) +
      times(8, (i) => { const s = (w + 24) / 8; const left = x - 12 + i * s; return path(`M${left} ${y - 142}h${s}v34q${-s / 2} 22 ${-s} 0z`, i % 2 ? a : b); }) + rect(x - 14, y - 152, w + 28, 12, a, 5) +
      times(3, (i) => { const s = (w - 16) / 3; const left = x + 8 + i * s; return rect(left, y + 8, s - 8, 36, "#c98a5a", 4) + times(14, () => circle(left + 8 + r() * (s - 24), y + 2 + r() * 12, 9, goods[(i * 2 + Math.floor(r() * 2) + Math.floor(x)) % 6])); }) +
      times(5, (i) => stroke(`M${x + 10} ${y + 62 + i * 18}h${w - 20}`, "#5a3a4b", 3));
    const lantern = (x, y, colour) => stroke(`M${x} ${y - 32}v14`, "#3a2f5e", 2) + circle(x, y, 32, `${colour}33`) + `<ellipse cx="${x}" cy="${y}" rx="17" ry="20" fill="${colour}"/>` + rect(x - 8, y - 23, 16, 6, "#8f4a5c", 2) + rect(x - 8, y + 17, 16, 6, "#8f4a5c", 2) + `<ellipse cx="${x}" cy="${y}" rx="7" ry="19" fill="#ffffff45"/>`;
    const back = gradient("g5", "#2e2a63", "#a0669c") + times(50, () => circle(r() * 800, r() * 170, 1 + r() * 1.6, "#fff")) + circle(660, 74, 36, "#fff3cf") +
      times(9, (i) => { const h = 90 + r() * 110; return rect(i * 92 - 10, 330 - h, 86, h + 60, pick(r, ["#4a4080", "#54478c", "#443a76"])) + times(6, (j) => rect(i * 92 + 6 + (j % 2) * 34, 344 - h + Math.floor(j / 2) * 32, 15, 18, r() < 0.65 ? "#ffd98a" : "#6d5fa8", 2)); }) +
      rect(0, 380, 800, 220, "#8a6a92") + times(70, () => rect(r() * 800, 400 + r() * 190, 32 + r() * 26, 13, pick(r, ["#7d5d86", "#97789e", "#a184a8"]), 6)) +
      stall(30, 330, 220, "#e4577f", "#fff3f0") + stall(300, 310, 210, "#f2a63a", "#fff8e6") + stall(560, 332, 214, "#3fa39a", "#effcf8") +
      stroke("M0 70Q200 160 400 80T800 90", "#3a2f5e", 3) + [[70, 128, "#ff9a5c"], [170, 146, "#ffd35c"], [275, 142, "#ff7f98"], [385, 118, "#ffd35c"], [490, 104, "#8fdcc0"], [600, 116, "#ff9a5c"], [715, 132, "#ff7f98"]].map(([x, y, c]) => lantern(x, y, c)).join("") +
      // Barrel, baskets and a sleeping cat
      `<ellipse cx="285" cy="540" rx="40" ry="46" fill="#a8683f"/>` + stroke("M248 522h74M248 558h74", "#5a4a6a", 6) + `<ellipse cx="285" cy="497" rx="32" ry="10" fill="#7a4a33"/>` +
      times(2, (i) => path(`M${390 + i * 110} 520h88l-12 52h-64z`, "#d9a066") + times(3, (j) => stroke(`M${396 + i * 110 + j * 3} ${533 + j * 13}h${76 - j * 6}`, "#b57c45", 3)) + times(16, () => circle(400 + i * 110 + r() * 68, 505 + r() * 16, 10, pick(r, i ? ["#7cc46a", "#a5d66e"] : ["#f0605f", "#ff8a7a"])))) +
      `<ellipse cx="690" cy="548" rx="50" ry="24" fill="#f2a65a"/>` + circle(646, 536, 19, "#f2a65a") + path("M632 526l2-18 12 11zM648 519l12-12 2 18z", "#f2a65a") + stroke("M640 538q3 3 6 0M650 538q3 3 6 0", "#6b4030", 2.5) + stroke("M735 556q34 8 22-22", "#e08f42", 12) + times(3, (i) => stroke(`M${680 + i * 16} 527l-3 14`, "#d07f38", 5));
    const front = leaves(r, 40, 575, 62, 34, 26, ["#4b8a6a", "#5fa57c", "#3b7359"], 18) + times(12, () => flower(5 + r() * 90, 545 + r() * 40, 5, pick(r, ["#ffd0e0", "#ffe08a"]))) + leaves(r, 790, 590, 40, 40, 14, ["#4b8a6a", "#5fa57c"], 18);
    return { back, front, slots: [[96, 264], [196, 300], [136, 366], [70, 430], [366, 250], [462, 282], [420, 352], [350, 410], [620, 270], [720, 304], [660, 372], [745, 440], [285, 486], [436, 500], [180, 540], [590, 560], [110, 540], [330, 180], [540, 210]] };
  }

  const SCENES = [
    { name: "Flower Garden", draw: garden },
    { name: "Cosy Library", draw: library },
    { name: "Coral Reef", draw: reef },
    { name: "Winter Village", draw: village },
    { name: "Night Market", draw: market }
  ];

  return { THINGS, SCENES };
})();
