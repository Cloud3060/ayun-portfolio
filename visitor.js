// Browser-local save slot. Points are derived from the collection, never from page hits.
window.installVisitor = function ({projects, t, showHome}) {
  const one = s => document.querySelector(s);
  const xpButton = one('#xp'), consoleButton = one('#stage');
  const book = one('#save-slot');
  const ids = projects.map(p => p.id);
  const key = 'ayun.pages-preview.v1', limit = 10, perWork = 20, perBolt = 2;
  const max = perWork * ids.length + limit * perBolt;
  let persistent = true, game = null, gainTimer;
  const slot = {seen:new Set(), caught:0, best:0};
  const natural = n => Number.isSafeInteger(n) && n>=0 ? n : 0;
  function read(){
    try {
      const saved = JSON.parse(localStorage.getItem(key) || '{}');
      if (Array.isArray(saved?.seen)) for (const id of saved.seen) if (ids.includes(id)) slot.seen.add(id);
      slot.caught = Math.min(limit, Math.max(slot.caught, natural(saved?.caught)));
      slot.best = Math.max(slot.best, natural(saved?.best));
    } catch { persistent = false; }
  }
  function write(){
    try {
      localStorage.setItem(key, JSON.stringify({...slot, seen:[...slot.seen]}));
      persistent = true;
    } catch { persistent = false; }
  }
  const score = () => perWork*slot.seen.size + perBolt*slot.caught;
  const level = () => score()===max ? 'LV.MAX' : 'LV.'+String(1+Math.floor(score()/20)).padStart(2,'0');
  const bolt = '<svg aria-hidden="true"><use href="#xp-bolt"/></svg>';
  const medal = `<svg class="storm-medal" viewBox="0 0 88 96" aria-hidden="true">
    <path fill="#ff593b" stroke="#131410" stroke-width="3" d="M25 55 11 89l17-5 8 9 8-26 9 26 9-9 15 5-14-34Z"/>
    <path fill="#fa9726" stroke="#131410" stroke-width="3" d="M28 5h32v5h11v8h7v10h5v27h-6v10h-8v6H58v5H30v-5H19v-6h-8V55H5V28h5V18h7v-8h11Z"/>
    <path fill="#ffdf28" stroke="#131410" stroke-width="3" d="M28 2h32v5h11v8h7v10h5v27h-6v10h-8v6H58v5H30v-5H19v-6h-8V52H5V25h5V15h7V7h11Z"/>
    <circle cx="44" cy="38" r="28" fill="#fff9c9" stroke="#131410" stroke-width="2.5"/>
    <image href="assets/storm-pixel.webp" x="19" y="13" width="50" height="50"/>
    <path fill="#fff" stroke="#131410" stroke-width="1.6" d="M73 3h4v6h6v4h-6v6h-4v-6h-6V9h6ZM5 51h4v4h4v4H9v4H5v-4H1v-4h4Z"/>
  </svg>`;
  const n2 = n => String(n).padStart(2,'0');

  function refresh(){
    const xp=score(), lv=level(), full=xp===max;
    document.documentElement.style.setProperty('--progress', (100*xp/max)+'%');
    document.documentElement.classList.toggle('storm-charged', full);
    one('#xp-level').textContent=lv;
    one('#xp-count').textContent=xp+' XP';
    xpButton.title=t('访客存档','Your save')+' · '+lv+' · '+xp+' / '+max+' XP';
    xpButton.setAttribute('aria-label',xpButton.title);
    consoleButton.title=t('点掌机玩接闪电 · 15 秒','Play Catch the bolts · 15s');
    consoleButton.setAttribute('aria-label',consoleButton.title);
    document.querySelectorAll('.panel-close').forEach(b=>b.setAttribute('aria-label',t('关闭','Close')));
    one('.arcade-best').textContent=n2(slot.best);
    game?.refresh();
    for(const id of ids) {
      const card=document.getElementById('work-'+id);
      if(card && slot.seen.has(id) && !card.querySelector('.xp-check')){
        const tick=document.createElement('span');
        tick.className='xp-check';
        tick.textContent='✓';
        tick.setAttribute('aria-label',t('已浏览','Viewed'));
        card.querySelector('.code').append(tick);
      }
    }
    if(book.open) showProgress();
  }
  function showProgress(){
    const full=score()===max;
    one('#save-stats').innerHTML='<div class="rank"><b>'+level()+'</b><strong>'+score()+' / '+max+' XP</strong></div>'+
      '<div class="meter" aria-hidden="true"><i></i></div>'+
      '<div class="rank-caption">'+bolt+'<span>'+(full ? t('已点亮「乌云闪电」徽章','Storm badge earned') :
      t('再获得 '+(20-score()%20)+' XP 升级', (20-score()%20)+' XP to level up'))+'</span></div>'+(full?medal:'');
    one('#save-progress').textContent=slot.seen.size+' / '+ids.length;
    one('#save-projects').innerHTML=projects.map(p=>{
      const seen=slot.seen.has(p.id);
      const title=t(p.title,p.en);
      return '<a href="#project/'+p.id+'" aria-label="'+title+' · '+(seen?t('已浏览','Viewed'):'+20 XP')+'">'+
        '<img src="assets/'+p.id+'.webp" alt=""><span>'+title+'</span>'+(seen?'<b aria-hidden="true">✓</b>':'')+'</a>';
    }).join('');
    one('#save-bolts').textContent=slot.caught+' / '+limit;
    one('#slot-end').textContent=persistent ? t('进度保存在当前浏览器','Progress saved in this browser') : t('进度仅保留在此页面','Progress lasts until this page closes');
  }
  function visit(id) {
    if(!ids.includes(id))return;
    read();
    if(slot.seen.has(id)) {refresh();return}
    slot.seen.add(id);
    write();
    refresh();
    const gain=one('#xp-gain');
    clearTimeout(gainTimer);
    gain.innerHTML=bolt+' +'+perWork+' XP · '+(score()===max?t('满级！','MAX!'):level());
    gain.classList.add('active');
    gainTimer=setTimeout(()=>{gain.classList.remove('active');gain.textContent=''},2200);
  }
  // Keep in-round XP separate until the full 15 seconds have elapsed.
  function roundProgress(caught){
    const count=Math.min(limit,slot.caught+caught);
    one('#round-info').textContent=slot.caught===limit ?
      t('已集齐','Complete') : t('收集 ','Bolts ')+count+' / '+limit;
  }
  function finishRound({score:points,caught,bombs}) {
    read();
    const before=score(), best=slot.best;
    // Bombs affect this run's score only. XP is earned for actual bolt pickups.
    slot.caught=Math.min(limit,slot.caught+natural(caught));
    slot.best=Math.max(best,natural(points));
    write();
    refresh();
    roundProgress(0);
    const gain=score()-before, earned=gain && score()===max;
    return ()=>{
      const result=t('得分 '+points+'　·　闪电 '+caught+'　·　炸弹 '+bombs,
        'Score '+points+' · Bolts '+caught+' · Bombs '+bombs);
      if(earned)return result+'\n'+t('满级！已点亮乌云闪电徽章','MAX! Storm badge earned');
      const reward=[gain?'+'+gain+' XP':'',points>best?t('新纪录！','New best!'):''].filter(Boolean);
      return result+(reward.length?'\n'+reward.join(' · '):'');
    };
  }
  function pause(){ game?.pause(); }
  function openBook(){
    pause();
    read();
    refresh();
    showProgress();
    book.showModal();
  }
  function exit(restore=true){
    if(!game)return;
    game.destroy(restore);
    game=null;
    if(restore) consoleButton.focus({preventScroll:true});
  }
  function play(){
    if(book.open) book.close();
    showHome();
    if(game){ game.focus();return; }
    read();
    refresh();
    game=window.mountBoltGame({t,onProgress:roundProgress,onFinish:finishRound,onExit:exit});
  }
  book.querySelector('.panel-close').onclick=()=>book.close();
  book.addEventListener('click',event=>{
    if(event.target!==book)return;
    const r=book.getBoundingClientRect();
    if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)book.close();
  });
  one('#save-projects').onclick=e=>{if(e.target.closest('a'))book.close()};
  consoleButton.onclick=one('#slot-play').onclick=play;
  xpButton.onclick=one('#to-save').onclick=openBook;
  one('#menu').addEventListener('click',pause);
  window.addEventListener('storage',e=>{if(e.key===key){read();refresh()}});
  window.addEventListener('popstate',()=>{if(book.open)book.close()});
  read();
  refresh();
  return {visit,refresh,pause,exit};
};
