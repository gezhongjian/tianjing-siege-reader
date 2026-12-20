/* 天京围城 · 逐日史料查验 — presentation only.
 * Reads the versioned reader contract `assets/ui-data.json` (or window.__UI_DATA__ in the offline bundle).
 * Does not read research files, classify evidence, or compute coverage numbers.
 */
(async function(){
'use strict';
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function fmt(n){return Number(n||0).toLocaleString('zh-CN');}
async function loadData(){
  if(window.__UI_DATA__) return window.__UI_DATA__;
  const url=new URL('assets/ui-data.json',document.baseURI).href;
  const res=await fetch(url,{cache:'no-store'});
  if(!res.ok) throw new Error('ui-data.json HTTP '+res.status);
  return res.json();
}
let DATA;
try{DATA=await loadData();}catch(err){
  const pane=document.getElementById('daypane');
  if(pane)pane.innerHTML='<div class="notice warn"><div><b>页面数据没有加载成功。</b>请刷新页面重试，或使用离线单文件。<br><small>'+esc(err.message)+'</small></div></div>';
  return;
}
const DAYS=DATA.days, SOURCES=DATA.sources, IMAGES=DATA.images, STATS=DATA.stats, META=DATA.meta;
const srcMap=new Map(SOURCES.map(s=>[s.id,s]));
const state={filter:'all',q:'',selected:'1862-06-03'};
function getDay(date){return DAYS.find(d=>d.date===date);}
function sourceChips(ids){return (ids||[]).map(id=>{let s=srcMap.get(id);return `<button type="button" class="source-chip" data-source="${esc(id)}" title="${esc(s?s.full:id)}">${esc(s?s.id+' · '+s.short:id)}</button>`;}).join('');}
function renderStats(){
  const items=[[fmt(STATS.zeng_curated),'曾国藩校读日'],[fmt(STATS.taiping_info_days),'太平天国有卡日'],[fmt(STATS.images),'史料图版']];
  $('#headerStats').innerHTML=items.map(([n,l])=>`<div class="stat"><b>${n}</b><span>${l}</span></div>`).join('');
  $('#nAll').textContent=DAYS.length;$('#nCur').textContent=STATS.zeng_curated;$('#nTP').textContent=STATS.taiping_info_days;
}
function renderQuick(){
  $('#quickSelect').innerHTML='<option value="">跳转重点日期…</option>'+DATA.quick.map(q=>`<option value="${esc(q.date)}">${esc(q.date)} · ${esc(q.label)}</option>`).join('');
}
function matches(d){
  if(state.filter==='curated'&&d.zeng.state!=='curated')return false;
  if(state.filter==='taiping'&&!d.taiping.count)return false;
  const q=state.q.trim().toLowerCase();
  return !q||d.search_text.includes(q);
}
const FILTER_LABEL={all:'全部日期',curated:'曾国藩已校读',taiping:'太平天国有卡'};
function renderList(){
  const arr=DAYS.filter(matches); let html='',lastMonth='';
  for(const d of arr){
    const mo=d.date.slice(0,7); if(mo!==lastMonth){html+=`<div class="month-label">${mo.slice(0,4)} 年 ${mo.slice(5,7)} 月</div>`;lastMonth=mo;}
    let marks='';
    if(d.zeng.state==='curated')marks+='<span class="mk z" title="曾国藩当日摘要已校读">曾</span>';
    if(d.taiping.hong_count)marks+='<span class="mk h" title="洪秀全本人言行、归因或状态">洪</span>';
    if(d.taiping.other_count)marks+='<span class="mk c" title="其他太平天国人物、军政或背景，不是洪秀全本人行动">太</span>';
    if(!marks)marks='<span class="dot-empty" title="本日尚无可读摘要"></span>';
    html+=`<button type="button" class="day-item${d.date===state.selected?' active':''}" data-date="${d.date}"><span class="day-num">${String(d.index).padStart(3,'0')}</span><span class="day-main"><b>${d.date}</b><small>${esc(d.qing_date)} · ${esc(d.weekday)}</small></span><span class="day-badges">${marks}</span></button>`;
  }
  $('#daylist').innerHTML=html||`<div class="no-results">没有符合当前筛选的日期。<br>可清空关键词或切回“全部”。</div>`;
  $('#listLabel').textContent=(state.q?'搜索：'+state.q+' · ':'')+FILTER_LABEL[state.filter];
  $('#listCount').textContent=arr.length+' / '+DAYS.length+' 日';
  $('#clearQ').style.display=state.q?'block':'none';
  $$('#filters .filter-btn').forEach(b=>b.classList.toggle('active',b.dataset.filter===state.filter));
}
function evidenceDetails(c){
  const flags=(c.flags||[]).filter(Boolean);
  const subject=c.subject?`<dt>行动者</dt><dd>${esc(c.subject)}</dd>`:'';
  return `<div class="details-row"><details class="evidence-details"><summary>核对证据 · ${esc(c.id)}</summary><div class="evidence-body">
    <div class="ev-title">${esc(c.title)}</div>
    <dl class="ev-meta">${subject}<dt>证据等级</dt><dd>${esc(c.evidence_level||'—')}</dd><dt>可信度</dt><dd>${esc(c.confidence||'见校勘说明')}</dd></dl>
    ${c.quote?`<blockquote class="ev-quote">${esc(c.quote)}</blockquote>`:''}
    ${flags.length?`<div class="ev-flags">${flags.map(x=>`<span class="flag">${esc(x)}</span>`).join('')}</div>`:''}
    <div class="sources-line"><span>依据</span>${sourceChips(c.source_ids)}</div>
    ${c.editor_note?`<div class="ev-note"><b>校勘说明：</b>${esc(c.editor_note)}</div>`:''}
  </div></details></div>`;
}
function readingBlock(c){
  const cls=c.actor_key==='hong'?'is-hong':c.actor_key==='other'?'is-taiping':c.actor_key==='context'?'is-context':'';
  return `<article class="reading-block ${cls}"><div class="reading-actor">${esc(c.actor_label)}</div><p class="reading-text">${esc(c.summary||c.title)}</p>${evidenceDetails(c)}</article>`;
}
function zengBlock(d){
  const z=d.zeng, ocr=d.ocr;
  let h=`<section class="person zeng"><div class="person-head"><div class="monogram">曾</div><div><h2>曾国藩</h2><div class="sub">两江总督 · 湘军最高统筹者 · 非围城前线主将</div></div></div><div class="person-rule"></div>`;
  if(z.state==='curated'){
    h+=z.cards.map(readingBlock).join('');
  }else if(z.state==='provisional'){
    h+=`<div class="notice warn"><span>◈</span><div><b>本日 OCR 暂编，尚未校成摘要。</b>日期与残句为推定，展开原文仅供回校线索，不作可读定本。</div></div>`;
  }else if(z.state==='ocr_only'){
    h+=`<div class="notice"><span>◈</span><div><b>本日手稿 OCR 已入库，尚未校读成摘要。</b>可展开机器 OCR 原文；它保留错讹，不是现代汉语定稿。</div></div>`;
  }else{
    h+=`<div class="notice warn"><span>◈</span><div><b>本日尚无可用逐日 OCR 块。</b>未定位不等于曾氏当日无日记或无活动，不代拟。</div></div>`;
  }
  if(ocr.available){
    const poor=ocr.quality==='poor_inferred';
    let warn='';
    if(poor)warn=`<div class="ocr-warn"><b>残损暂编：</b>${esc(ocr.editor_note||'日期/文句为推定，需回校原影或排印全集。')}</div>`;
    else if(ocr.editor_note)warn=`<div class="ocr-warn"><b>标题/断限校记：</b>${esc(ocr.editor_note)}</div>`;
    h+=`<div class="details-row"><details class="ocr-details"><summary>${poor?'查看残损暂编 OCR 原文（仅作线索）':'查看当日手稿 OCR 原文 · '+ocr.chars+'字'}</summary><div class="ocr-body">${warn}<div class="ocr-text">${esc(ocr.text)}</div><div class="ocr-foot">${esc(ocr.volume||'')} · 标题OCR「${esc(ocr.heading||'无/残')}」 · 网页机器OCR原样，保留讹字，不以整理代替影印校勘。</div></div></details></div>`;
  }
  return h+'</section>';
}
function taipingBlock(d){
  let h=`<section class="person taiping"><div class="person-head"><div class="monogram">太</div><div><h2>太平天国</h2><div class="sub">包含洪秀全与其他天国人物、军政信息 · 逐段标明行动者</div></div></div><div class="person-rule"></div>`;
  if(d.taiping.count){
    h+=d.taiping.cards.map(readingBlock).join('');
  }else if(d.date>'1864-06-01'){
    h+=`<p class="quiet-empty"><b>本日暂无其他太平天国有据信息卡。</b>洪秀全已过死亡锚点（暂定1864-06-01）；不虚构其身后活动，也不把无卡写成当日无事。</p>`;
  }else{
    h+=`<p class="quiet-empty"><b>本日暂无定位到具体日期的太平天国有据信息卡。</b>不等于当天无事；有日期、行动者和来源者才会写在这里。</p>`;
  }
  return h+'</section>';
}
function renderDay(d){
  const index=DAYS.indexOf(d), tc=d.taiping.count;
  const gist=d.gist?`<section class="day-gist" aria-label="本日小结" title="据当日已校史料或待校OCR提炼；证据与限制见下"><div class="gist-head"><span class="gist-label">本日小结</span></div><p class="gist-text">${esc(d.gist)}</p></section>`:'';
  const status=[
    d.zeng.state==='curated'?'<span class="tag ok">曾国藩：已校读</span>':'<span class="tag neutral">曾国藩：未校读</span>',
    tc?`<span class="tag red">太平天国：有卡 ${tc} 条</span>`:'<span class="tag neutral">太平天国：本日暂无卡</span>',
    `<span class="stage-badge">${esc(d.stage)}</span>`
  ].join('');
  $('#daypane').innerHTML=`<div class="doc-top"><div><div class="doc-no">DAY ${String(d.index).padStart(3,'0')} / ${DAYS.length} &nbsp;·&nbsp; 逐日档案</div><h1 class="date-title">${d.date}</h1><div class="qing-line">${esc(d.qing_date)}<span class="sep">/</span><span class="weekday">${esc(d.weekday)}</span></div></div><div class="seal">史料<br>查验</div></div>
    <div class="meta-line">${status}</div>
    ${gist}
    ${zengBlock(d)}${taipingBlock(d)}
    <div class="sheet-foot"><div class="hint"><span class="mini-seal">核</span><span>正文只列一次；点「核对证据」展开引文、可信度与校勘。</span></div><div><button class="next-btn" type="button" data-step="-1" ${index<=0?'disabled':''}>← 前一日</button> <button class="next-btn" type="button" data-step="1" ${index>=DAYS.length-1?'disabled':''}>后一日 →</button></div></div>`;
}
function scrollSidebarToActive(){
  const list=$('#daylist'), active=$('#daylist .day-item.active'); if(!list||!active)return;
  const a=active.getBoundingClientRect(), l=list.getBoundingClientRect();
  if(a.top<l.top+28||a.bottom>l.bottom-4){list.scrollTop += a.top-l.top-(l.height-a.height)/2;}
}
function selectDay(date,updateHash=true){
  const d=getDay(date);if(!d)return;state.selected=date;renderDay(d);
  $$('#daylist .day-item').forEach(b=>b.classList.toggle('active',b.dataset.date===date));
  scrollSidebarToActive();
  $('#quickSelect').value=DATA.quick.some(q=>q.date===date)?date:'';
  if(updateHash){try{history.replaceState(null,'','#d='+date);}catch(e){}}
  if(updateHash&&window.matchMedia('(max-width:760px)').matches)$('#daypane').scrollIntoView({behavior:'smooth',block:'start'});
}
function clearForQuick(){if(state.filter!=='all'||state.q){state.filter='all';state.q='';$('#q').value='';renderList();}}
function renderGallery(){
  const ordered=['li-gongci','zeng-portrait','hong-portrait','diary-cover'].map(id=>IMAGES.find(x=>x.id===id)).filter(Boolean);
  const feature=ordered[0],rest=ordered.slice(1);
  const plate=(im,featured)=>{const extra=im.id==='diary-cover'?' cover':'';return `<figure class="plate ${featured?'feature':'small'+extra}"><button type="button" class="zoom" data-lightbox="${esc(im.id)}" aria-label="放大：${esc(im.title)}"><img src="${esc(im.src)}" alt="${esc(im.title)}"></button><figcaption><span class="plate-kind">${esc(im.kind)}</span><h3>${esc(im.title)}</h3><p>${esc(im.description)}</p><p><b>用途：</b>${esc(im.use_in_html)}</p><p class="limit"><b>边界：</b>${esc(im.limits)}</p><div class="credit">来源：${esc(im.source)}${im.source_url?` · <a href="${esc(im.source_url)}" target="_blank" rel="noopener">公开来源页 ↗</a>`:''}</div><div class="plate-actions"><a class="download" href="${esc(im.src)}" download="${esc(im.file)}">下载图版</a><span class="sha">SHA-256 ${esc(im.sha256||'见构建清单')}</span></div></figcaption></figure>`;};
  if(feature)$('#plateFeature').innerHTML=plate(feature,true);
  $('#platesRest').innerHTML=rest.map(im=>plate(im,false)).join('');
}
function renderMethod(){
  $('#rules').innerHTML=DATA.method.rules.map(r=>`<li>${esc(r)}</li>`).join('');
  const ordered=SOURCES.slice().sort((a,b)=>a.id.localeCompare(b.id));
  $('#sourcelist').innerHTML=ordered.map(s=>`<article class="source-item" id="src-${esc(s.id)}"><div class="source-head"><span class="sid">${esc(s.id)}</span><h4>${esc(s.short)}${s.used_count?`<span class="used">本快照卡引 ${s.used_count} 次</span>`:''}</h4></div><p class="source-full">${esc(s.full)}</p><p class="source-kv"><b>性质：</b>${esc(s.kind)}</p><p class="source-kv"><b>可用之处：</b>${esc(s.strength)}</p><p class="source-kv"><b>限制：</b>${esc(s.limitation)}</p><a href="${esc(s.url)}" target="_blank" rel="noopener">原始/公开来源 ↗</a></article>`).join('');
  $('#limitsBox').innerHTML=`<div class="notice warn"><span>◈</span><div><b>当前只到“基础史料库＋部分逐日校读”，不是全期完稿。</b>曾校读 ${STATS.zeng_curated} / ${STATS.days} 日，其余较可读OCR尚待逐旬校读；卷十八残损暂编仍不是定校文本。<b>太平天国栏已泛化</b>，目前有据信息覆盖 ${STATS.taiping_info_days} 日：洪秀全本人/归因 ${STATS.taiping_hong_days} 日，其他人物或军政 ${STATS.taiping_other_days} 日；其余日期尚无太平天国有据信息卡，不等于无事。关键约日、天历换算、死因异说等仍需原件或原表复核。</div></div><div class="snapshot" style="margin-top:9px"><b>图版说明：</b>${IMAGES.length} 幅图片只是人物/版本/文献形态背景；本快照没有把任何一幅图谎称为某日的曾国藩原稿影印页。要逐日以图校字，须后续取得可授权的原稿扫描并与OCR段序对位。</div>`;
  const last=META.research_last_run||{};
  $('#snapshotBox').innerHTML=`<b>快照生成：</b>${esc(META.generated)}<br><b>口径：</b>${esc(META.scope||'')}<br><b>研究进度：</b>${esc(META.snapshot)}<br><b>研究更新：</b>${esc(META.research_updated)}　·　最近轮：${esc(last.id||'—')}（${esc(last.time||'—')}）<br><b>结构校验：</b>${esc(META.validation||'—')}（仅格式/日期/ID一致，不是史学认证）<br><b>覆盖：</b>${STATS.days} 日历日；${STATS.zeng_ocr_full} 日有 OCR/暂编块；${STATS.zeng_curated} 日有曾国藩校读摘要；${STATS.evidence_cards} 张有效证据卡；太平天国有卡 ${STATS.taiping_info_days} 日（洪秀全本人/归因 ${STATS.taiping_hong_days} 日，其他人物/军政 ${STATS.taiping_other_days} 日）。<br><b>数据契约：</b>${esc(DATA.schema||'')}`;
}
function openSource(id){showView('method');const el=document.getElementById('src-'+id);if(el){$$('.source-item.highlight').forEach(x=>x.classList.remove('highlight'));el.classList.add('highlight');setTimeout(()=>el.scrollIntoView({behavior:'smooth',block:'center'}),40);}}
function showView(name){$$('.view').forEach(v=>v.classList.toggle('active',v.id==='view-'+name));$$('.tabbtn').forEach(b=>b.classList.toggle('active',b.dataset.view===name));if(location.hash.startsWith('#view='))history.replaceState(null,'','#view='+name);window.scrollTo({top:0,behavior:'smooth'});}
let lastFocus=null;
function openLightbox(id){const im=IMAGES.find(x=>x.id===id);if(!im)return;lastFocus=document.activeElement;$('#lbImg').src=im.src;$('#lbImg').alt=im.title;$('#lbCaption').innerHTML=`<b>${esc(im.title)}</b><small>${esc(im.kind)} · ${esc(im.limits)}</small>`;$('#lightbox').classList.add('open');document.body.style.overflow='hidden';$('#lbClose').focus();}
function closeLightbox(){$('#lightbox').classList.remove('open');$('#lbImg').removeAttribute('src');document.body.style.overflow='';if(lastFocus)lastFocus.focus();}
document.addEventListener('click',e=>{
  const t=e.target;
  const tab=t.closest('.tabbtn');if(tab){showView(tab.dataset.view);return;}
  const item=t.closest('.day-item');if(item){selectDay(item.dataset.date);return;}
  const fb=t.closest('.filter-btn');if(fb){state.filter=fb.dataset.filter;renderList();const first=DAYS.find(matches);if(first)selectDay(first.date,false);return;}
  const sc=t.closest('[data-source]');if(sc){openSource(sc.dataset.source);return;}
  const step=t.closest('[data-step]');if(step&&!step.disabled){let i=DAYS.findIndex(d=>d.date===state.selected)+Number(step.dataset.step);if(DAYS[i]){clearForQuick();selectDay(DAYS[i].date);}return;}
  const lb=t.closest('[data-lightbox]');if(lb){openLightbox(lb.dataset.lightbox);return;}
  if(t.closest('#lbClose')||t.id==='lightbox'){closeLightbox();return;}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#lightbox').classList.contains('open'))closeLightbox();});
$('#quickSelect').addEventListener('change',e=>{if(e.target.value){clearForQuick();selectDay(e.target.value);}});
$('#q').addEventListener('input',e=>{state.q=e.target.value.trim();renderList();const arr=DAYS.filter(matches);if(arr.length&&!arr.some(d=>d.date===state.selected))selectDay(arr[0].date,false);});
$('#clearQ').addEventListener('click',()=>{state.q='';$('#q').value='';renderList();$('#q').focus();});
$('#printBtn').addEventListener('click',()=>window.print());
window.addEventListener('hashchange',()=>{const m=location.hash.match(/^#d=(\d{4}-\d{2}-\d{2})$/);if(m){clearForQuick();selectDay(m[1],false);}const v=location.hash.match(/^#view=(gallery|method|archive)$/);if(v)showView(v[1]);});
renderStats();renderQuick();renderList();renderGallery();renderMethod();
const hm=location.hash.match(/^#d=(\d{4}-\d{2}-\d{2})$/);if(hm&&getDay(hm[1])){clearForQuick();selectDay(hm[1],false);}else{selectDay(state.selected,false);}
const hv=location.hash.match(/^#view=(gallery|method|archive)$/);if(hv)showView(hv[1]);
})();
