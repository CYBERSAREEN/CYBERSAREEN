// Draws every card in light and dark into profile/cards/ and writes README.md.
import { readFile, writeFile, mkdir, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import sharp from "sharp";
import subsetFont from "subset-font";
import * as icons from "simple-icons";

const at = p => new URL(p, import.meta.url), require = createRequire(import.meta.url);
const cfg = JSON.parse(await readFile(at("./config.json")));
const real = await readFile(at("./data/github.json")).then(JSON.parse, () => null);
const T = {
  light: { card: "#FBF3EC", line: "#EAD3CC", text: "#1E0B0C", dim: "#7A5E5A", hot: "#E1141A", sq: ["#F1E2DD", "#F7C6BF", "#F08A80", "#E1141A", "#9A0B10"] },
  dark: { card: "#140A0B", line: "#2E1A1C", text: "#FBF3EC", dim: "#A98F8B", hot: "#FF5A5E", sq: ["#24100F", "#5A0D12", "#9A1218", "#E1141A", "#FF5A5E"] },
};
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const unesc = s => s.replace(/&(amp|lt|gt|quot);/g, m => ({ "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"' })[m]);
const rnd = seed => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const woff = w => readFile(require.resolve(`@fontsource/jetbrains-mono/files/jetbrains-mono-latin-${w}-normal.woff2`));
const fonts = { 400: await woff(400), 700: await woff(700) };

function sample() {
  const r = rnd(7), weeks = [], d = new Date(Date.UTC(2026, 0, 4));
  for (let w = 0; w < 53; w++) weeks.push(Array.from({ length: 7 }, () => {
    const n = r() < .45 ? 0 : Math.ceil(r() * 8), o = [d.toISOString().slice(0, 10), n, n ? Math.min(4, Math.ceil(n / 2)) : 0];
    d.setUTCDate(d.getUTCDate() + 1); return o;
  }));
  return { commits: 120, prs: 8, issues: 3, stars: 5, repos: 12, total: 400, langs: { Python: 50, JavaScript: 30, HTML: 20 }, weeks };
}
const D = real ?? sample();

// One clock for every card: build, hold, clear. Delays ripple the build; the resting state is the finished card.
const CYCLE = 13;
const css = `
@keyframes pop{0%{opacity:0;transform:scale(0)}3%{opacity:1;transform:scale(1.15)}5%,88%{opacity:1;transform:none}93%,100%{opacity:0;transform:scale(0)}}
@keyframes in{0%{opacity:0;transform:translateY(8px)}4%,88%{opacity:1;transform:none}93%,100%{opacity:0}}
@keyframes flip{0%{opacity:0;transform:scaleX(0)}5%,88%{opacity:1;transform:none}93%,100%{opacity:0;transform:scaleX(0)}}
@keyframes drop{0%{opacity:0;transform:translateY(-60px)}4%,88%{opacity:1;transform:none}93%,100%{opacity:0;transform:none}}
@keyframes draw{0%{transform:scaleY(0)}22%,88%{transform:none}93%,100%{transform:scaleY(0)}}
@keyframes sweep{0%,30%{transform:translateX(-300px);opacity:0}34%{opacity:.35}52%{transform:translateX(900px);opacity:.35}53%,100%{transform:translateX(900px);opacity:0}}
.a{animation:pop ${CYCLE}s both infinite;transform-box:fill-box;transform-origin:center}.a.i{animation-name:in}.a.f{animation-name:flip}.a.d{animation-name:drop}.a.l{animation-name:draw;transform-origin:top}.sw{animation:sweep ${CYCLE}s linear infinite}
text{font-family:JBM,monospace}
@media(prefers-reduced-motion:reduce){.a,.sw{animation:none}.sw{opacity:0}}`;
const A = (kind, delay) => `class="a ${kind}" style="animation-delay:${delay.toFixed(2)}s"`;
const t = (x, y, s, size, fill, { w = 400, a = "start", attr = "" } = {}) => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="${a}" ${attr} font-weight="${w}">${esc(s)}</text>`;
const sq = (x, y, s, fill, attr = "") => `<rect x="${+x.toFixed(1)}" y="${+y.toFixed(1)}" width="${+s.toFixed(1)}" height="${+s.toFixed(1)}" rx="${+(s * .22).toFixed(1)}" fill="${fill}" ${attr}/>`;
const head = (c, title, sub, note) => t(36, 50, title, 22, c.text, { w: 700 }) + (sub ? t(36 + title.length * 13.3 + 14, 50, sub, 16, c.dim) : "") + note;

async function card(name, w, h, alt, draw, usesData) {
  for (const [mode, c] of Object.entries(T)) {
    const note = usesData && !real ? t(w - 36, 50, "Sample data", 14, c.dim, { a: "end" }) : "";
    const body = draw(c, mode, note);
    let ff = "";
    for (const k of [400, 700]) {
      const s = [...new Set([...body.matchAll(new RegExp(`font-weight="${k}">([^<]*)<`, "g"))].map(m => unesc(m[1])).join(""))].join("");
      if (s) ff += `@font-face{font-family:JBM;font-weight:${k};src:url(data:font/woff2;base64,${(await subsetFont(fonts[k], s, { targetFormat: "woff2" })).toString("base64")}) format("woff2")}`;
    }
    await writeFile(at(`./cards/${name}-${mode}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(alt)}"><title>${esc(alt)}</title><style>${ff}${css}</style><rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="18" fill="${c.card}" stroke="${c.line}" stroke-width="2"/>${body}</svg>`);
  }
}

const FONT = { A: "01110100011000111111100011000110001", B: "11110100011000111110100011000111110", C: "01111100001000010000100001000001111", D: "11110100011000110001100011000111110", E: "11111100001000011110100001000011111", F: "11111100001000011110100001000010000", G: "01111100001000010011100011000101111", H: "10001100011000111111100011000110001", I: "11111001000010000100001000010011111", J: "00111000100001000010000101001001100", K: "10001100101010011000101001001010001", L: "10000100001000010000100001000011111", M: "10001110111010110001100011000110001", N: "10001110011010110011100011000110001", O: "01110100011000110001100011000101110", P: "11110100011000111110100001000010000", Q: "01110100011000110001101011001001101", R: "11110100011000111110101001001010001", S: "01111100001000001110000010000111110", T: "11111001000010000100001000010000100", U: "10001100011000110001100011000101110", V: "10001100011000110001100010101000100", W: "10001100011000110001101011101110001", X: "10001100010101000100010101000110001", Y: "10001100010101000100001000010000100", Z: "11111000010001000100010001000011111" };
await rm(at("./cards/"), { recursive: true, force: true });
await mkdir(at("./cards/"), { recursive: true });

// 1. header
const N = 40, px = await sharp(await readFile(at("./avatar.jpg"))).resize(N, N, { fit: "cover" }).removeAlpha().raw().toBuffer();
const lum = Array.from({ length: N * N }, (_, i) => (.3 * px[i * 3] + .59 * px[i * 3 + 1] + .11 * px[i * 3 + 2]) / 255);
const back = new Set(), st = [];                                   // plain background: flood in from the edges
for (let i = 0; i < N; i++) st.push(i, i * N, i * N + N - 1);
while (st.length) {
  const i = st.pop(); if (back.has(i) || lum[i] < .86) continue;
  back.add(i); const x = i % N, y = (i / N) | 0;
  if (x) st.push(i - 1); if (x < N - 1) st.push(i + 1); if (y) st.push(i - N); if (y < N - 1) st.push(i + N);
}
const face = lum.filter((_, i) => !back.has(i)).sort((a, b) => a - b), rank = v => face.findIndex(f => f >= v) / face.length;
await card("header", 1280, 420, `${cfg.name}. ${cfg.role}. ${cfg.location}.`, (c, mode) => {
  const ramp = mode === "dark" ? ["#3a0c0f", "#5A0D12", "#7d0f15", "#9A1218", "#c4141a", "#ee3036", "#FF7A7D"] : ["#4d0508", "#74080c", "#9A0B10", "#bf1016", "#E1141A", "#ef6a62", "#F7B1A8"];
  let g = "";
  for (let x = 0; x < N; x++) {
    g += `<g ${A("", x * .035)}>`;
    for (let y = 0; y < N; y++) { const i = y * N + x; g += sq(30 + x * 9, 30 + y * 9, 7.4, back.has(i) ? c.sq[0] : ramp[Math.min(6, Math.floor(rank(lum[i]) * 7))]); }
    g += "</g>";
  }
  const cols = cfg.name.length * 6 + 1, P = Math.min(20, 820 / cols), x0 = 425, y0 = 88, r = rnd(11);
  for (let x = 0; x < cols; x++) for (let y = 0; y < 9; y++) {
    const gx = x - 1, L = Math.floor(gx / 6), on = gx >= 0 && gx % 6 < 5 && y > 0 && y < 8 && FONT[cfg.name[L]]?.[(y - 1) * 5 + gx % 6] === "1";
    g += sq(x0 + x * P, y0 + y * P, P * .82, c.sq[r() < .22 ? 1 : 0]);
    if (on) g += sq(x0 + x * P, y0 + y * P, P * .82, r() < .2 ? c.sq[mode === "dark" ? 4 : 4] : c.sq[3], A("", 1 + x * .05 + y * .02));
  }
  g += `<clipPath id="n"><rect x="${x0}" y="${y0}" width="${cols * P}" height="${9 * P}"/></clipPath><g clip-path="url(#n)"><rect class="sw" x="${x0}" y="${y0}" width="90" height="${9 * P}" fill="#fff" opacity="0"/></g>`;
  const by = y0 + 9 * P;
  return g + `<g ${A("i", 2.6)}>` + t(x0, by + 48, cfg.role, 23, c.text, { w: 700 }) + "</g>" + `<g ${A("i", 2.9)}>` + sq(x0, by + 71, 12, c.sq[3]) + t(x0 + 24, by + 82, cfg.location, 18, c.dim) + "</g>";
});

// 2. about
const aboutAlt = "About, as a git log: " + cfg.about.map(a => a.join(", ")).join(". ");
await card("about", 1280, 90 + cfg.about.length * 46 + 24, aboutAlt, c => {
  const y = i => 104 + i * 46;
  let g = head(c, "about", "git log --graph", "") + `<rect x="45" y="${y(0) - 6}" width="3" height="${(cfg.about.length - 1) * 46}" fill="${c.sq[3]}" ${A("l", .2)}/>`;
  cfg.about.forEach(([m, d], i) => {
    const hash = createHash("sha1").update(m).digest("hex").slice(0, 7), hd = i ? "" : "(HEAD -> main) ";
    g += `<g ${A("i", .3 + i * .4)}>` + sq(38, y(i) - 14, 17, c.sq[i ? 3 : 4]) + t(76, y(i), hash, 18, c.hot) + (hd ? t(168, y(i), hd, 18, c.hot, { w: 700 }) : "") + t(168 + hd.length * 10.85, y(i), m, 18, c.text) + t(1244, y(i), d, 16, c.dim, { a: "end" }) + "</g>";
  });
  return g;
});

// 3. stack
const LINE = { burpsuite: "M4 3h11l5 5v13H4zM8 12h8M8 16h5", metasploit: "M4 4h16v10l-8 7-8-7zM8 8v5M12 8v7M16 8v5", owasp: "M12 3l8 4v6c0 4-3 7-8 8-5-1-8-4-8-8V7zM9 12l2 2 4-4", linkedin: "M4 9v11M4 4v1M10 20V9M10 14c0-3 7-5 7 0v6", email: "M3 6h18v12H3zM3 7l9 6 9-6", wireshark: "M3 18c3-1 4-12 12-14-3 6 1 11 6 14z" };
const icon = (slug, x, y, s, col) => {
  const k = Object.values(icons).find(i => i?.slug === slug), at = `transform="translate(${x} ${y}) scale(${s / 24})"`;
  return k ? `<path ${at} d="${k.path}" fill="${col}"/>` : `<path ${at} d="${LINE[slug] ?? "M4 4h16v16H4z"}" fill="none" stroke="${col}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
};
const stackAlt = "Stack: " + cfg.stack.map(s => s.split(":")[0]).join(", ");
await card("stack", 1280, 92 + Math.ceil(cfg.stack.length / 8) * 152, stackAlt, c => cfg.stack.reduce((g, s, i) => {
  const [n, slug] = s.split(":"), x = 36 + (i % 8) * 152, y = 78 + ((i / 8) | 0) * 152;
  return g + `<g ${A("f", .2 + i * .12)}><rect x="${x}" y="${y}" width="140" height="140" rx="16" fill="${c.sq[0]}"/>${icon(slug, x + 48, y + 28, 44, c.hot)}${t(x + 70, y + 112, n, 15, c.text, { a: "middle" })}</g>`;
}, head(c, "stack", "tools I work with", "")));

// 4. stats
const S5 = [["commits", D.commits], ["PRs", D.prs], ["issues", D.issues], ["stars", D.stars], ["repos", D.repos]];
const statsAlt = "Public GitHub stats: " + S5.map(s => `${s[1]} ${s[0]}`).join(", ");
await card("stats", 630, 400, statsAlt, (c, m, note) => S5.reduce((g, [n, v], i) => {
  const k = v ? Math.max(1, Math.min(9, Math.round(Math.log10(v + 1) * 3.4))) : 0, x = 52 + i * 110, box = (b, f, a = "") => `<rect x="${x}" y="${318 - b * 24}" width="82" height="19" rx="5" fill="${f}" ${a}/>`;
  for (let b = 0; b < 9; b++) g += box(b, c.sq[0]) + (b < k ? box(b, c.sq[b === k - 1 ? 4 : 3], A("d", .3 + i * .25 + b * .09)) : "");
  return g + t(x + 41, 108, v, 22, c.text, { w: 700, a: "middle", attr: A("i", .6 + i * .25 + k * .09) }) + t(x + 41, 366, n, 16, c.dim, { a: "middle" });
}, head(c, "stats", "public work", note)), true);

// 5. languages: largest remainder, so the squares add up to 100
const LT = Object.values(D.langs).reduce((a, b) => a + b, 0) || 1, L = Object.entries(D.langs).sort((a, b) => b[1] - a[1]), top = L.slice(0, 4), rest = L.slice(4).reduce((a, l) => a + l[1], 0);
if (rest) top.push(["Other", rest]);
let pc = top.map(([n, v]) => [n, Math.floor(v / LT * 100), v / LT * 100 % 1]);
[...pc].sort((a, b) => b[2] - a[2]).slice(0, 100 - pc.reduce((a, p) => a + p[1], 0)).forEach(p => p[1]++);
pc = pc.filter(p => p[1]);
const langAlt = "Languages in public repos: " + pc.map(p => `${p[0]} ${p[1]}%`).join(", ");
await card("languages", 630, 400, langAlt, (c, m, note) => {
  const col = [c.sq[3], c.sq[4], c.sq[2], c.sq[1], c.dim]; let g = head(c, "languages", "1 square = 1%", note), i = 0;
  pc.forEach(([, p], k) => { for (let q = 0; q < p; q++, i++) g += sq(40 + (i % 10) * 29.5, 82 + ((i / 10) | 0) * 29.5, 25, col[k], A("", .2 + i * .03)); });
  return pc.reduce((g, [n, p], k) => g + `<g ${A("i", .5 + k * .3)}>` + sq(376, 100 + k * 50, 18, col[k]) + t(406, 115 + k * 50, n, 17, c.text) + t(594, 115 + k * 50, p + "%", 17, c.dim, { a: "end" }) + "</g>", g);
}, true);

// 6. streak
const days = D.weeks.flat(), today = new Date().toISOString().slice(0, 10); let best = [0, 0], run = 0, cur = 0;
days.forEach((d, i) => { run = d[1] ? run + 1 : 0; if (run > best[0]) best = [run, i]; });
for (let i = days.length - 1; i >= 0; i--) { if (days[i][0] > today) continue; if (days[i][1]) cur++; else if (days[i][0] !== today) break; }
const fmt = s => new Date(s + "T00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }), from = best[1] - best[0] + 1, dy = n => `${n} day${n === 1 ? "" : "s"}`;
const streakAlt = `${D.total} contributions in the last year. Current streak ${dy(cur)}. Longest streak ${dy(best[0])}.`;
await card("streak", 1280, 290, streakAlt, (c, m, note) => {
  let g = head(c, "streak", "one year of contributions", note), i = 0;
  D.weeks.forEach((w, x) => {
    let hot = ""; g += `<g ${A("", x * .03)}>`;
    for (const [dt, , lv] of w) {
      const X = 36 + x * 17.4, Y = 88 + new Date(dt + "T00:00Z").getUTCDay() * 24; g += sq(X, Y, 14, c.sq[Math.min(lv, 3)]);
      if (best[0] && i >= from && i <= best[1]) hot += sq(X - 1, Y - 1, 16, c.sq[4], `${A("", 2.2 + (i - from) * .16)} stroke="${c.text}" stroke-width="1.5"`);
      i++;
    }
    g += "</g>" + hot;
  });
  return [["contributions, last 12 months", D.total], ["current streak", dy(cur)], [`longest, ${best[0] ? `${fmt(days[from][0])} to ${fmt(days[best[1]][0])}` : "none yet"}`, dy(best[0])]].reduce((g, [a, v], k) => g + `<g ${A("i", .6 + k * .5)}>` + t(996, 106 + k * 62, v, 25, c.text, { w: 700 }) + t(996, 128 + k * 62, a, 14, c.dim) + "</g>", g);
}, true);

// 7. projects
await card("projects", 1280, 80, "Projects", c => head(c, "projects", "ls ./repos", ""));
const LC = { Python: 3, Shell: 2, TypeScript: 4, JavaScript: 4 };
for (const [i, p] of cfg.projects.entries()) await card(`project-${i + 1}`, 630, 220, `${p.name}: ${p.text}`, c => {
  const l = [""]; for (const w of p.text.split(" ")) (l.at(-1) + " " + w).length > 48 ? l.push(w) : l[l.length - 1] = (l.at(-1) + " " + w).trim();
  let x = 594, g = `<g ${A("i", .2 + i * .3)}>` + sq(36, 34, 20, c.sq[3]) + t(70, 52, p.name, 23, c.text, { w: 700 }) + "</g>";
  l.forEach((s, k) => { g += t(36, 96 + k * 27, s, 18, c.dim, { attr: A("i", .5 + i * .3 + k * .15) }); });
  g += `<circle cx="44" cy="180" r="7" fill="${c.sq[LC[p.lang] ?? 3]}"/>` + t(60, 186, p.lang, 16, c.text);
  for (const tag of [...p.tags].reverse()) { const w = tag.length * 9.1 + 24; x -= w; g += `<g ${A("f", .9 + i * .3)}><rect x="${x}" y="164" width="${w}" height="32" rx="8" fill="${c.sq[0]}"/>${t(x + w / 2, 185, tag, 15, c.text, { a: "middle" })}</g>`; x -= 10; }
  return g;
});

// 8. links, 9. footer
for (const [n, slug] of cfg.links) await card(`link-${n.toLowerCase()}`, 300, 84, n, c => `<g ${A("f", .2)}>` + icon(slug, 48, 27, 30, c.hot) + t(98, 50, n, 21, c.text, { w: 700 }) + "</g>");
await card("footer", 1280, 150, "git push origin main. Everything up-to-date.", c => {
  let g = t(36, 48, "$ git push origin main", 20, c.text, { w: 700, attr: A("i", 0) });
  for (let i = 0; i < 55; i++) g += sq(36 + i * 22, 68, 18, c.sq[0]) + sq(36 + i * 22, 68, 18, c.sq[i > 51 ? 4 : 3], A("", .5 + i * .05));
  return g + t(36, 122, "Everything up-to-date", 18, c.dim, { attr: A("i", 3.4) });
});

const pic = (n, alt, w) => `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${n}-dark.svg"><img src="profile/cards/${n}-light.svg" width="${w}" alt="${esc(alt)}"></picture>`;
const link = (u, s) => `<a href="${esc(u)}">${s}</a>`;
await writeFile(at("../README.md"), `<!-- Written by profile/render.mjs. Edit profile/config.json instead. -->
${pic("header", `${cfg.name}. ${cfg.role}. ${cfg.location}.`, "100%")}
${pic("about", aboutAlt, "100%")}
${pic("stack", stackAlt, "100%")}
<p align="center">${pic("stats", statsAlt, "49%")} ${pic("languages", langAlt, "49%")}</p>
${pic("streak", streakAlt, "100%")}
${pic("projects", "Projects", "100%")}
<p align="center">${cfg.projects.map((p, i) => link(`https://github.com/${cfg.username}/${p.name}`, pic(`project-${i + 1}`, `${p.name}: ${p.text}`, "49%"))).join(" ")}</p>
<p align="center">${cfg.links.map(([n, , u]) => link(u, pic(`link-${n.toLowerCase()}`, n, "23%"))).join(" ")}</p>
${pic("footer", "git push origin main. Everything up-to-date.", "100%")}
`);
console.log("Cards written", real ? "with real numbers" : "with sample data");
