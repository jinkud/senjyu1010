/* SENJYU 今日の手話：データとイラスト（omikuji.html / fanclub.html 共通） */
var SIGNS=[
 {w:'ありがとう',how:'左手の甲の上に、右手を垂直に立てて乗せ、そのまま上へ上げる。',art:'thanks'},
 {w:'大丈夫',how:'右手の指先を左胸に当て、そのまま右胸へ移す。',art:'ok'},
 {w:'がんばる',how:'両手のこぶしを胸の前で、2回ほど下に引き下ろす。',art:'fight'},
 {w:'好き',how:'親指と人差し指を開いてのど元に当て、閉じながら下へ下ろす。',art:'like'},
 {w:'うれしい',how:'両手のひらを胸の前で、交互に上下させる。',art:'happy'},
 {w:'おめでとう',how:'両手をすぼめて上に向け、ぱっと開きながら上げる。',art:'congrats'}];
/* ---- 手話のイラスト（イメージ図） ---- */
const K='#0d0e11',T='#0b7d77',SK='#f6d9c4';
const bust=()=>`<rect width="220" height="200" rx="14" fill="#eef9f8"/><path d="M40 200 C44 150 70 130 110 130 C150 130 176 150 180 200Z" fill="#fff" stroke="${K}" stroke-width="2.5"/><circle cx="110" cy="70" r="30" fill="${SK}" stroke="${K}" stroke-width="2.5"/><path d="M80 62 C84 34 136 34 140 62 C130 48 92 48 80 62Z" fill="${K}"/><circle cx="100" cy="72" r="2.6" fill="${K}"/><circle cx="120" cy="72" r="2.6" fill="${K}"/><path d="M102 84 Q110 90 118 84" stroke="${K}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
const flat=(x,y,w,h,r=0)=>`<rect x="${x-w/2}" y="${y-h/2}" width="${w}" height="${h}" rx="${Math.min(w,h)/2}" fill="${SK}" stroke="${K}" stroke-width="2.5" transform="rotate(${r} ${x} ${y})"/>`;
const fist=(x,y)=>`<rect x="${x-14}" y="${y-13}" width="28" height="26" rx="9" fill="${SK}" stroke="${K}" stroke-width="2.5"/><path d="M${x-8} ${y-4}h16M${x-8} ${y+3}h16" stroke="${K}" stroke-width="1.6"/>`;
const arr=(d)=>`<path d="${d}" stroke="${T}" stroke-width="3.5" fill="none" stroke-linecap="round" marker-end="url(#ah)"/>`;
const defs=`<defs><marker id="ah" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="${T}"/></marker></defs>`;
const ART={
 thanks:()=>flat(110,158,70,16)+flat(112,138,14,40)+arr('M132 146 L132 112'),
 ok:()=>flat(140,160,16,40,-30)+arr('M138 140 Q110 124 84 140'),
 fight:()=>fist(84,146)+fist(136,146)+arr('M60 132 L60 170')+arr('M160 132 L160 170')+`<text x="110" y="186" text-anchor="middle" font-size="13" font-weight="700" fill="${T}">×2</text>`,
 like:()=>`<rect x="96" y="96" width="26" height="22" rx="8" fill="${SK}" stroke="${K}" stroke-width="2.5"/><path d="M98 100 L84 92 M120 100 L132 90" stroke="${K}" stroke-width="5" stroke-linecap="round"/><path d="M98 100 L84 92 M120 100 L132 90" stroke="${SK}" stroke-width="2" stroke-linecap="round"/>`+arr('M146 104 L146 148')+`<rect x="98" y="150" width="24" height="22" rx="8" fill="${SK}" stroke="${K}" stroke-width="2.5" opacity=".9"/><path d="M104 150 l6 -6 l6 6" stroke="${K}" stroke-width="2.5" fill="none" stroke-linejoin="round"/>`,
 happy:()=>flat(82,150,16,40)+flat(138,150,16,40)+arr('M62 160 L62 130')+arr('M158 130 L158 160'),
 congrats:()=>`<circle cx="88" cy="166" r="11" fill="${SK}" stroke="${K}" stroke-width="2.5"/><circle cx="132" cy="166" r="11" fill="${SK}" stroke="${K}" stroke-width="2.5"/>`+arr('M88 150 L74 116')+arr('M132 150 L146 116')+[[-1],[1]].map(([s])=>[0,1,2].map(i=>`<path d="M${110+s*(34+i*8)} ${104-i*6} l${s*8} -8" stroke="${T}" stroke-width="3" stroke-linecap="round"/>`).join('')).join('')};
var signSVG=s=>`<svg viewBox="0 0 220 200" role="img" aria-label="手話「${s.w}」のイメージ図">${defs}${bust()}${ART[s.art]()}</svg>`;

