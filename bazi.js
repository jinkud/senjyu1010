/* SENJYU 四柱推命エンジン（節入り＝太陽黄経、真太陽時補正つき） */
(function(root){
const STEMS='甲乙丙丁戊己庚辛壬癸'.split('');
const BRANCHES='子丑寅卯辰巳午未申酉戌亥'.split('');
const ELEM=['木','火','土','金','水'];
const STEM_E=[0,0,1,1,2,2,3,3,4,4];
const BR_E=[4,2,0,0,2,1,1,2,3,3,2,4];
const rad=d=>d*Math.PI/180, n360=x=>((x%360)+360)%360;

// ユリウス日（UT）
function jd(y,m,d,h){ if(m<=2){y-=1;m+=12} const A=Math.floor(y/100),B=2-A+Math.floor(A/4);
  return Math.floor(365.25*(y+4716))+Math.floor(30.6001*(m+1))+d+B-1524.5+h/24 }
// 太陽の視黄経と均時差（Meeus 低精度式）
function sun(J){ const T=(J-2451545)/36525;
  const L0=n360(280.46646+36000.76983*T+0.0003032*T*T), M=n360(357.52911+35999.05029*T-0.0001537*T*T);
  const C=(1.914602-0.004817*T-0.000014*T*T)*Math.sin(rad(M))+(0.019993-0.000101*T)*Math.sin(rad(2*M))+0.000289*Math.sin(rad(3*M));
  const om=125.04-1934.136*T, lon=n360(L0+C-0.00569-0.00478*Math.sin(rad(om)));
  const e=0.016708634-0.000042037*T, eps=23.439291-0.0130042*T, yy=Math.tan(rad(eps/2))**2;
  const E=yy*Math.sin(2*rad(L0))-2*e*Math.sin(rad(M))+4*e*yy*Math.sin(rad(M))*Math.cos(2*rad(L0))-0.5*yy*yy*Math.sin(4*rad(L0))-1.25*e*e*Math.sin(2*rad(M));
  return {lon, eot:E*4*180/Math.PI} } // eot: 分

const pillar=i=>({i:((i%60)+60)%60, s:((i%10)+10)%10, b:((i%12)+12)%12, get name(){return STEMS[this.s]+BRANCHES[this.b]}});
const fromSB=(s,b)=>{for(let i=0;i<60;i++)if(i%10===s&&i%12===b)return pillar(i)};

// 日柱：2000-01-01 = 戊午（54）
function dayIndex(y,m,d){ return 54+Math.round(jd(y,m,d,12)-jd(2000,1,1,12)) }

/* calc({y,m,d, hour?, minute?, lon?, tz?})
   hour 未指定なら時柱なし。lon 未指定なら標準時のまま（真太陽時補正なし）。tz は UTC との時差（日本は 9） */
function calc(o){
  const tz=o.tz??9, hasT=Number.isFinite(o.hour);
  const hh=hasT?o.hour+(o.minute||0)/60:12;
  const Jut=jd(o.y,o.m,o.d,hh-tz);
  const S=sun(Jut);
  // 真太陽時（場所と均時差で補正）
  let corr=0; if(hasT&&Number.isFinite(o.lon)) corr=(o.lon-tz*15)*4+S.eot;
  const local=new Date(Date.UTC(o.y,o.m-1,o.d,0,0,0)+ (hh*60+corr)*60000);
  const Y=local.getUTCFullYear(),Mo=local.getUTCMonth()+1,D=local.getUTCDate(),H=local.getUTCHours()+local.getUTCMinutes()/60;
  // 年：立春（黄経315°）で切り替え
  let yr=o.y; if(o.m<=2 && S.lon>=270 && S.lon<315) yr-=1; if(o.m===1&&S.lon<270)yr-=0;
  const year=pillar(yr-4);
  // 月：節（立春から30°ごと）
  const mi=Math.floor(n360(S.lon-315)/30);           // 0=寅月
  const month=fromSB((((year.s%5)*2+2+mi)%10),(2+mi)%12);
  const day=pillar(dayIndex(Y,Mo,D));
  let hour=null;
  if(hasT){ const hb=Math.floor(((H+1)%24)/2); hour=fromSB((day.s*2+hb)%10,hb) }
  return {year,month,day,hour,sunLon:S.lon,trueSolar:hasT?{h:Math.floor(H),m:Math.round((H%1)*60)%60,corr}:null}
}

// 十神：dm=日干、x=相手の干 or 支（kind 's'|'b'）
const TEN=[['比肩','劫財'],['食神','傷官'],['偏財','正財'],['偏官','正官'],['偏印','印綬']];
function rel(dmS,e2,yang2){ const e=STEM_E[dmS]; return (e2-e+5)%5 }
function tenGod(dmS,idx,kind){ const e2=kind==='s'?STEM_E[idx]:BR_E[idx], y2=kind==='s'?idx%2===0:idx%2===0, r=rel(dmS,e2);
  return {r, name:TEN[r][(dmS%2===0)===y2?0:1]} }

// 命式の分析：五行バランス、身強弱、用神
function analyze(ch){
  const dm=ch.day.s, cnt=[0,0,0,0,0];
  const parts=[['s',ch.year.s,1],['b',ch.year.b,1],['s',ch.month.s,1],['b',ch.month.b,2],['s',ch.day.s,1],['b',ch.day.b,1]];
  if(ch.hour)parts.push(['s',ch.hour.s,1],['b',ch.hour.b,1]);
  let st=0;
  parts.forEach(([k,i,w],n)=>{ const e=k==='s'?STEM_E[i]:BR_E[i]; cnt[e]+=1; if(n===4)return; const r=rel(dm,e); st+=(r===0||r===4)?w:-w });
  const strong=st>0;
  const fav=strong?[1,2,3]:[0,4];
  const favE=fav.map(r=>(STEM_E[dm]+r)%5);
  return {cnt,strong,score:st,fav,favE}
}

const CLASH=(a,b)=>Math.abs(a-b)===6;
const HARMONY=(a,b)=>[[0,1],[2,11],[3,10],[4,9],[5,8],[6,7]].some(([x,y])=>(a===x&&b===y)||(a===y&&b===x));
const COMBINE=(a,b)=>Math.abs(a-b)===5;

// 今日の運勢スコア
function daily(ch,an,today){
  const dm=ch.day.s, t=calc(today);
  const ts=tenGod(dm,t.day.s,'s'), tb=tenGod(dm,t.day.b,'b'), tm=tenGod(dm,t.month.s,'s');
  let sc=0; const why=[];
  if(an.fav.includes(ts.r)){sc+=2;why.push(`今日の天干「${STEMS[t.day.s]}」はあなたの用神（${ts.name}）`)} else {sc-=1;why.push(`今日の天干「${STEMS[t.day.s]}」は${ts.name}の気`)}
  if(an.fav.includes(tb.r)){sc+=1.5}else sc-=0.5;
  if(an.fav.includes(tm.r))sc+=0.5;
  if(CLASH(t.day.b,ch.day.b)){sc-=2;why.push(`今日の地支「${BRANCHES[t.day.b]}」が日支「${BRANCHES[ch.day.b]}」と冲`)}
  if(HARMONY(t.day.b,ch.day.b)){sc+=1.5;why.push(`今日の地支「${BRANCHES[t.day.b]}」が日支と支合`)}
  if(COMBINE(t.day.s,dm)){sc+=1;why.push(`今日の天干が日干「${STEMS[dm]}」と干合`)}
  return {today:t,ts,tb,sc,why}
}

root.Bazi={STEMS,BRANCHES,ELEM,STEM_E,BR_E,calc,analyze,tenGod,daily,jd,sun,dayIndex,fromSB};
})(typeof window!=='undefined'?window:globalThis);
