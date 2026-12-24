(() => {
  'use strict';
  const spriteURL=new URL('assets/storm-pixel.webp',document.currentScript.src).href;
  const duration=15, countdownSeconds=3;
  const dropRate=seconds=>1+1.3*seconds/duration;
  const lanes=[0,1,2,3,4,5,6];
  const pick=items=>items[Math.floor(Math.random()*items.length)];
  const digits=n=>String(n).padStart(2,'0');
  const ink='#131c12';
  const font={
    1:[12,28,60,12,12,12,12,63,63],2:[62,127,99,3,14,56,96,127,127],
    3:[126,127,3,3,30,3,3,127,126],4:[6,14,30,54,102,127,127,6,6],
    5:[127,127,96,126,127,3,3,127,126],
    A:[28,62,119,99,99,127,127,99,99],B:[126,127,99,99,126,99,99,127,126],
    D:[124,126,103,99,99,99,103,126,124],E:[127,127,96,96,126,96,96,127,127],
    I:[63,63,12,12,12,12,12,63,63],L:[96,96,96,96,96,96,96,127,127],
    M:[99,119,127,127,107,99,99,99,99],O:[62,127,99,99,99,99,99,127,62],
    P:[126,127,99,99,127,126,96,96,96],R:[126,127,99,99,127,126,108,102,99],
    S:[63,127,96,96,62,3,3,127,126],T:[63,63,12,12,12,12,12,12,12],
    U:[99,99,99,99,99,99,99,127,62],'!':[3,3,3,3,3,3,0,3,3]
  };
  // The title is pixel lettering, with the same yellow bolt as the site badge.
  function titleArt(text){
    let x=0, d='',mark='';
    for(const c of text){
      if(c===' '){x+=3;continue}
      if(c==='*'){
        mark='<use href="#xp-bolt" x="'+x+'" y="-.45" width="8" height="10" color="#131410"/>';
        x+=9;continue;
      }
      const width=c==='!'?2:(c==='I'||c==='T')?6:7;
      font[c].forEach((row,y)=>{
        for(let i=0; i<width;){
          if(!(row&(1<<(width-1-i)))){i++;continue}
          const start=i++;
          while(i<width && (row&(1<<(width-1-i))))i++;
          d+='M'+(x+start)+' '+y+'h'+(i-start)+'v1H'+(x+start)+'Z';
        }
      });
      x+=width+1;
    }
    return '<svg aria-hidden="true" viewBox="0 -.5 '+(x+1)+' 10"><g transform="translate(1.5 0) skewX(-8)"><path class="bolt-glyph" d="'+d+'"/>'+mark+'</g></svg>';
  }
  const fullFrame='polygon(0% 0%,100% 0%,100% 100%,0% 100%)';
  function lcdFrame(hero){
    const transform=hero.querySelector('.hh-lcd')?.getScreenCTM();
    if(!transform)return 'polygon(75% 50%,75% 50%,75% 50%,75% 50%)';
    const rect=hero.getBoundingClientRect();
    const points=[[178,125],[422,125],[422,311],[178,311]].map(([x,y])=>{
      const p=new DOMPoint(x,y).matrixTransform(transform);
      return ((p.x-rect.left)/rect.width*100)+'% '+((p.y-rect.top)/rect.height*100)+'%';
    });
    return 'polygon('+points.join(',')+')';
  }

  window.mountBoltGame=function({t,onProgress,onFinish,onExit}){
    const get=id=>document.getElementById(id);
    const home=get('home'),field=get('arcade'),deck=get('arcade-controls');
    const hero=field.parentElement, intro=hero.querySelector('.hero-inner');
    // The CSS media query also selects the palette for the LCD. A canvas
    // needs its color space on the first context request, including the sky.
    const lime=getComputedStyle(document.documentElement).getPropertyValue('--lime').trim();
    const wantsP3=lime.startsWith('color(display-p3');
    function lcdContext(layer){
      if(wantsP3){
        try{
          const context=layer.getContext('2d',{colorSpace:'display-p3'});
          if(context)return context;
        }catch{} // Older WebViews can reject the color-space option.
      }
      return layer.getContext('2d');
    }
    const canvas=get('bolt-sky'), ctx=lcdContext(canvas);
    const sky=document.createElement('canvas'), sprite=new Image();
    const skyCtx=lcdContext(sky);
    const wide=wantsP3 && [ctx,skyCtx].every(c=>c.getContextAttributes?.()?.colorSpace==='display-p3');
    const gameLime=wide?lime:'#b8fa39';
    field.style.setProperty('--game-lime',gameLime);
    const nightCloud=document.createElement('canvas');
    const nightInk='#0a0e19', keyline='#dae4ff';
    const icons=new Map();
    const isNight=()=>document.documentElement.dataset.theme==='dark';
    let night=isNight();
    const main=get('bolt-main'),exit=get('arcade-exit'),again=main.querySelector('span');
    const arrows=Array.from(deck.querySelectorAll('.bolt-move'));
    const hint=get('bolt-tip'),title=get('bolt-title'),total=get('bolt-score'),clock=get('bolt-time');
    const meter=field.querySelector('.bolt-track i');
    const rate=get('bolt-rate'),count=get('bolt-count');
    const events=new AbortController();
    const listen=(el,name,cb,options={})=>el.addEventListener(name,cb,{...options,signal:events.signal});
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const focus=()=>main.focus({preventScroll:true});
    const keys=new Map();
    let frame=0,prev=0,mode='idle',score=0,elapsed=0,next=0;
    let caught=0,bombs=0,wave=0,readyLeft=0;
    let x=.5,lastLane=3,target=null,held=null,drag=null,result=null;
    let w,h,unit,cloud,px,edge,falling=[],hits=[];
    const direction=()=>held?.dir || Array.from(keys.values()).pop() || 0;
    // Keep both tips of the cloud inside the screen, even in portrait mode.
    const clamp=v=>{
      const margin=Math.max(.055,(cloud*.4+2)/w);
      return Math.max(margin,Math.min(1-margin,v));
    };
    const startClip=lcdFrame(hero);
    field.getAnimations().forEach(a=>a.cancel());
    home.classList.add('is-playing');
    intro.inert=true;
    deck.hidden=field.hidden=false;
    const transition=(from,to,ms)=>{
      if(reduced.matches)return;
      field.animate([{clipPath:from},{clipPath:to}],{
        duration:ms,easing:'cubic-bezier(.26,.82,.26,1)'
      });
    };
    transition(startClip,fullFrame,420);
    if(!reduced.matches)deck.animate([{opacity:0,translate:'0 10px'},{opacity:1,translate:'0 0'}],{duration:280});

    // Positions use fractions of the field. Changing orientation never resets a round.
    function resize(){
      const size=hero.getBoundingClientRect();
      if(!size.width || !size.height)return;
      home.style.setProperty('--deck-space',Math.ceil(deck.parentElement.getBoundingClientRect().height)+'px');
      px=Math.max(1,Math.min(5,Math.round(Math.min(size.height/173,size.width/208))));
      w=Math.round(size.width/px);
      h=Math.round(hero.clientHeight/px);
      if(!w || !h)return;
      sky.width=w; sky.height=h;
      canvas.width=w*px;canvas.height=h*px;
      ctx.setTransform(px,0,0,px,0,0);
      ctx.imageSmoothingEnabled=false;
      window.paintBoltSky(skyCtx,w,h,night,wide?gameLime:null);
      cloud=Math.max(23,Math.round(Math.min(h*.265,w*.21)));
      edge=Math.max(1,Math.round(cloud*px/84));
      icons.clear();
      unit=Math.max(1,Math.round(cloud/21));
      x=clamp(x);
      if(target!==null)target=clamp(target);
      draw();
    }
    // Use the backing bitmap for a fine outer edge, independent of the LCD grid.
    function drawCloud(left,top){
      if(!night){
        ctx.drawImage(sprite,left,top,cloud,cloud);
        return;
      }
      const size=cloud*px;
      if(nightCloud.width!==size+edge*2 || nightCloud.height!==nightCloud.width){
        nightCloud.width=nightCloud.height=size+edge*2;
        const face=nightCloud.getContext('2d');
        face.imageSmoothingEnabled=false;
        for(const dx of [-edge,0,edge])for(const dy of [-edge,0,edge]){
          if(dx||dy)face.drawImage(sprite,edge+dx,edge+dy,size,size);
        }
        face.globalCompositeOperation='source-in';
        face.fillStyle=keyline;
        face.fillRect(0,0,nightCloud.width,nightCloud.height);
        face.globalCompositeOperation='source-over';
        // The three curls in the avatar are transparent. Back just these
        // cutouts with white so the skyline never breaks their strokes.
        face.fillStyle='#fffef5';
        const grid=n=>edge+Math.round(size*n/56);
        for(const [x1,y1,x2,y2] of [[14,11,24,21],[30,11,41,21],[16,22,28,32]]){
          face.fillRect(grid(x1),grid(y1),grid(x2)-grid(x1),grid(y2)-grid(y1));
        }
        face.drawImage(sprite,edge,edge,size,size);
      }
      ctx.save();
      ctx.resetTransform();
      ctx.drawImage(nightCloud,left*px-edge,top*px-edge);
      ctx.restore();
    }
    // A single closed silhouette, with the glint and amber bevel inside the rim.
    const lightning=[
      '.....###########.',
      '.....###########.',
      '.....##hwwwwwy##.',
      '....###hyyyyg##..',
      '....##hyyyyyg##..',
      '...###hyyyyg##...',
      '...##hyyyyg######',
      '..###hyyyg#######',
      '..##hyyyyhhhhhy##',
      '.###hyyyyyyyyg##.',
      '.##hyyyyyyyyg##..',
      '##gggggyyyyg##...',
      '#######yyyg##....',
      '######yyyg##.....',
      '....##yyg##......',
      '...##yyg##.......',
      '...##yg##........',
      '..##yg##.........',
      '..##g##..........',
      '.#####...........',
      '.###.............'
    ];
    // Build each icon once per theme/size, shared by the countdown and drops.
    function makeIcon(shape,palette,cell,pad){
      const image=document.createElement('canvas');
      image.width=shape[0].length*cell+2*pad;
      image.height=shape.length*cell+2*pad;
      const art=image.getContext('2d');
      // Edge only the ink, leaving the fuse sparks and highlights untouched.
      if(night){
        art.fillStyle=keyline;
        shape.forEach((line,row)=>{
          for(const run of line.matchAll(/#+/g)){
            art.fillRect(run.index*cell,row*cell,run[0].length*cell+pad*2,cell+pad*2);
          }
        });
      }
      art.setTransform(cell,0,0,cell,pad,pad);
      shape.forEach((line,row)=>{
        for(let i=0;i<line.length;){
          const start=i++,symbol=line[start];
          while(line[i]===symbol)i++;
          if(symbol==='.')continue;
          art.fillStyle=palette[symbol];
          art.fillRect(start,row,i-start,1);
        }
      });
      return image;
    }
    function paintSprite(shape,palette,cx,cy,cell,centerY){
      const pad=night?edge:0;
      if(!icons.has(shape))icons.set(shape,makeIcon(shape,palette,cell,pad));
      const icon=icons.get(shape);
      ctx.save();
      ctx.resetTransform();
      ctx.drawImage(icon,Math.round(cx*px-icon.width/2),Math.round(cy*px-centerY*cell)-pad);
      ctx.restore();
    }
    const gold={'#':ink,w:'#fffbc5',h:'#fff568',y:'#ffdf16',g:'#ffac0d'};
    const nightGold={...gold,'#':nightInk};
    function bolt(cx,cy){
      const cell=Math.max(1,Math.round(cloud*px/44));
      paintSprite(lightning,night?nightGold:gold,cx,cy,cell,10.5);
    }
    // A round red shell and a white cross stay distinct from the yellow zigzag
    // even when the two sprites appear in adjacent lanes on a narrow screen.
    const shell=[
      '...........y..',
      '..........ywy.',
      '........##.y..',
      '.......#......',
      '.....#####....',
      '.....#ggg#....',
      '...#########..',
      '..#rrrrrrrrr#.',
      '.#rwwrrrrrrrd#',
      '.#rwrrrrrrrrd#',
      '.#rrrwwrrwwrd#',
      '.#rrrrwwwwrrd#',
      '.#rrrrrwwrrrd#',
      '.#rrrrwwwwrdd#',
      '.#rrrwwrrwwdd#',
      '..#rrrrrrddd#.',
      '...#ddddddd#..',
      '....#######...'
    ];
    const colors={'#':ink,r:'#f34028',d:'#ab2017',w:'#fffbed',g:'#69736c',y:'#ffae00'};
    const nightColors={...colors,'#':nightInk,g:'#929eb6'};
    function bomb(cx,cy){
      const cell=Math.max(1,Math.round(cloud*px/32));
      paintSprite(shell,night?nightColors:colors,cx,cy,cell,11);
      if(reduced.matches||Math.floor(elapsed*7)%2===0){
        const u=cell/px,left=Math.round(cx*px-7*cell)/px,top=Math.round(cy*px-11*cell)/px;
        ctx.fillStyle='#f4491f';
        ctx.fillRect(left+11*u,top-2*u,u,u);
        ctx.fillRect(left+14*u,top+u,u,u);
        ctx.fillRect(left+8*u,top-u,u,u);
      }
    }
    const numbers=['111101101101111','010110010010111','111001111100111'];
    function hitEffect(hit,cy,half){
      const phase=(elapsed-hit.at)/.4;
      const tx=Math.max(11,Math.min(w-11,Math.round(hit.x*w)));
      const ty=Math.round(cy-half-(.03+.09*phase)*h);
      const danger=hit.kind==='bomb';
      if(danger&&!reduced.matches){
        for(let i=0;i<8;i++){
          const angle=i*Math.PI/4;
          const r=cloud*(.31+.55*phase);
          ctx.fillStyle=i%2?'#ffec5b':'#fb4324';
          ctx.fillRect(Math.round(tx+Math.cos(angle)*r),Math.round(cy+Math.sin(angle)*r),3,3);
        }
      }
      ctx.fillStyle=night?(danger?'#ff927a':gameLime):(danger?'#a31e0d':ink);
      if(hit.delta){
        ctx.fillRect(tx-8,ty-2,7,2);
        if(!danger)ctx.fillRect(tx-6,ty-5,2,8);
      }
      const num=numbers[Math.abs(hit.delta)];
      for(let n=0;n<num.length;n++){
        if(num[n]==='1')ctx.fillRect(tx+(hit.delta?1:-3)+n%3*2,ty-6+Math.floor(n/3)*2,2,2);
      }
      ctx.fillStyle=danger?'#ff492a':'#ffffbd';
      for(const s of [-1,1]){
        ctx.fillRect(tx+s*Math.round(11+phase*9),ty,3,3);
        ctx.fillRect(tx+s*Math.round(6+phase*6),ty-8,2,2);
      }
    }
    function draw(){
      if(!w || mode==='closed')return;
      ctx.drawImage(sky,0,0);
      const cx=Math.round(x*w),cy=Math.round(h*.835);
      // The sky under the HUD stays clear of falling sprites.
      ctx.save();
      ctx.beginPath();ctx.rect(0,h*.15,w,h);ctx.clip();
      if(mode==='running')for(const b of falling){
        if(b.kind==='bomb')bomb(b.x*w,b.y*h);
        else bolt(b.x*w,b.y*h);
      }
      if(mode==='idle' && w/h>1.22){
        bolt(w*.13,h*.42);bomb(w*.87,h*.42);
      }
      if(mode==='countdown'){
        const offset=Math.min(w*.29,h*.35);
        bolt(w*.5-offset,h*.42);bomb(w*.5+offset,h*.42);
      }
      ctx.restore();
      const half=Math.round(cloud/2);
      ctx.fillStyle=night?gameLime:ink;
      ctx.fillRect(cx-Math.round(cloud*.32),Math.round(h*.958),Math.round(cloud*.64),1.5);
      if(sprite.naturalWidth)drawCloud(cx-half,cy-half);
      else bolt(cx,cy);
      if(mode==='running')for(const hit of hits)hitEffect(hit,cy,half);
      field.classList.toggle('bomb-hit',mode==='running'&&hits.some(hit=>hit.kind==='bomb'));
      const speed=dropRate(elapsed);
      const label=speed.toFixed(1)+'×';
      if(rate.textContent!==label)rate.textContent=label;
      field.classList.toggle('high-speed',speed>=1.95);
      const left=Math.max(0,duration-elapsed);
      const seconds=(Math.ceil(left*10-1e-7)/10).toFixed(1);
      if(clock.textContent!==seconds)clock.textContent=seconds;
      if(total.textContent!==digits(score))total.textContent=digits(score);
      meter.style.transform='scaleX('+(left/duration)+')';
      field.classList.toggle('last-seconds',left<4);
    }
    function showCount(){
      const value=String(Math.ceil(readyLeft-1e-7));
      if(count.textContent===value)return;
      count.textContent=value;
      title.innerHTML=titleArt(value);
      if(!reduced.matches)title.animate([
        {transform:'scale(1.22)'},{transform:'scale(.95)',offset:.7},{transform:'scale(1)'}
      ],{duration:220,easing:'ease-out'});
    }
    function refresh(){
      if(mode==='closed')return;
      field.setAttribute('aria-label',t('接闪电','Bolt Drop'));
      rate.parentElement.title=t('下落速度','Drop speed');
      deck.setAttribute('aria-label',t('游戏操控','Game controls'));
      exit.setAttribute('aria-label',t('退出游戏','Exit game'));
      exit.title=exit.getAttribute('aria-label')+' (Esc)';
      arrows[0].setAttribute('aria-label',t('向左移动','Move left'));
      arrows[1].setAttribute('aria-label',t('向右移动','Move right'));
      again.textContent={idle:t('开始游戏','Start'),countdown:t('暂停','Pause'),running:t('暂停','Pause'),paused:t('继续','Resume'),finished:t('再玩一次','Play again')}[mode];
      title.setAttribute('aria-label',{idle:t('接闪电','Bolt Drop'),countdown:t('开局倒计时','Starting in'),running:'',paused:t('已暂停','Paused'),finished:t('时间到','Time up')}[mode]);
      if(mode!=='countdown')count.textContent='';
      if(mode==='countdown'){
        showCount();
        hint.textContent=t('闪电 +1　·　炸弹 −2','Bolts +1  ·  Bombs −2');
      }else if(mode!=='running'){
        title.innerHTML=titleArt({idle:'BOLT*DROP',paused:'PAUSED',finished:'TIME UP!'}[mode]);
        hint.textContent=mode==='finished' ? result() : mode==='paused' ?
          t('已暂停，按下方「继续」回到游戏','Paused. Press Resume to continue.') :
          t('左右移动小乌云，接闪电 +1，碰炸弹 −2！','Move the cloud. Catch bolts (+1). Dodge bombs (−2)!');
      } else hint.textContent='';
      get('to-save').hidden=mode!=='finished';
      onProgress?.(mode==='finished'?0:caught);
    }
    function syncKeys(){
      for(const btn of arrows){
        btn.disabled=mode!=='running';
        btn.classList.toggle('held',direction()===Number(btn.dataset.dir));
      }
    }
    function setMode(m){
      mode=m;
      field.dataset.mode=deck.dataset.mode=mode;
      held=target=drag=null;
      keys.clear();
      syncKeys();
      refresh();
      draw();
    }
    function spawnWave(){
      // Each bolt must be reachable from the previous lane, even with the keys.
      const lane=pick(lanes.filter(n=>n!==lastLane && Math.abs(n-lastLane)<=2));
      const drop=(kind,n)=>falling.push({kind,x:.08+.14*n,y:.11});
      drop('bolt',lane);
      // Two practice drops, then occasional bombs, then a few double hazards.
      const hazards=wave<2?0:next<5?(wave%2===0?1:0):next<10?1:1+wave%2;
      if(hazards){
        const danger=lanes.filter(n=>n!==lane && Math.abs(n-lane)<=2);
        const first=Math.random()<.55?lastLane:pick(danger);
        drop('bomb',first);
        if(hazards===2)drop('bomb',pick(danger.filter(n=>n!==first)));
      }
      lastLane=lane;
      wave++;
      next+=.9-.45*next/duration;
    }
    function step(dt){
      elapsed+=dt;
      const dir=direction();
      if(dir)x=clamp(x+dir*.76*dt);
      else if(target!==null)x=clamp(x+Math.max(-1.55*dt,Math.min(1.55*dt,target-x)));
      if(elapsed>=next && next<duration-.72)spawnWave();
      // A shared velocity speeds up the entire field, including items in flight.
      const dy=.46*dropRate(elapsed)*dt;
      falling=falling.filter(b=>{
        b.y+=dy;
        const danger=b.kind==='bomb';
        // Hit zones stay narrower than the 0.14 lane gap on portrait screens.
        const reach=danger?Math.min(.061,Math.max(.03,(cloud*.27+unit*3)/w)):
          Math.min(.075,Math.max(.041,(cloud*.40+unit*3)/w));
        if(b.y>=.835-cloud*.35/h && b.y<=.88 && Math.abs(x-b.x)<=reach){
          const delta=danger?-Math.min(2,score):1;
          score+=delta;
          if(danger)bombs++;
          else {caught++;onProgress?.(caught)}
          hits.push({kind:b.kind,x:b.x,at:elapsed,delta});
          return false;
        }
        return b.y<1.1;
      });
      hits=hits.filter(hit=>elapsed-hit.at<.4);
    }
    const active=()=>mode==='running'||mode==='countdown';
    function tick(now){
      if(!active())return;
      let dt=Math.max(0,(now-prev)/1000);
      prev=Math.max(now,prev);
      // One frame clock owns both phases. Pausing preserves fractional seconds.
      if(mode==='countdown'){
        readyLeft-=dt;
        if(readyLeft>1e-7){
          showCount();
          frame=requestAnimationFrame(tick);
          return;
        }
        dt=Math.max(0,-readyLeft);
        readyLeft=0;
        setMode('running');
      }
      dt=Math.min(duration-elapsed,dt);
      while(dt>0){
        const slice=Math.min(dt,1/120);
        step(slice);dt-=slice;
      }
      if(elapsed>=duration-1e-7){
        elapsed=duration;
        result=onFinish({score,caught,bombs});
        setMode('finished');
        return;
      }
      draw();
      frame=requestAnimationFrame(tick);
    }
    function pause(){
      if(!active())return;
      cancelAnimationFrame(frame);
      setMode('paused');
    }
    function toggle(){
      if(active()){pause();return}
      if(mode!=='paused'){
        caught=bombs=wave=score=elapsed=next=0;
        readyLeft=countdownSeconds;
        lastLane=3; x=.5;
        hits=[]; falling=[]; result=null;
        onProgress?.(0);
      }
      if(hero.getBoundingClientRect().top<getHeaderHeight()-1)window.scrollTo({top:0,behavior:'instant'});
      setMode(readyLeft>0?'countdown':'running');
      focus();prev=performance.now();frame=requestAnimationFrame(tick);
    }
    const getHeaderHeight=()=>document.querySelector('.header').offsetHeight;
    listen(main,'click',toggle);
    listen(exit,'click',()=>onExit());
    listen(window,'blur',pause);
    listen(window,'pagehide',pause);
    listen(window,'scroll',()=>{
      if(hero.getBoundingClientRect().bottom<getHeaderHeight()+hero.offsetHeight*.74)pause();
    },{passive:true});
    listen(document,'visibilitychange',()=>{if(document.hidden)pause()});
    function move(e){
      if(mode!=='running'||!e.isPrimary||direction())return;
      if(e.pointerType!=='mouse'&&drag!==e.pointerId)return;
      const r=canvas.getBoundingClientRect();
      if(r.width)target=clamp((e.clientX-r.left)/r.width);
    }
    listen(canvas,'pointerdown',e=>{
      if(mode!=='running'||e.button!==0||!e.isPrimary)return;
      focus();
      drag=e.pointerId;
      canvas.setPointerCapture(drag);
      move(e);
    });
    listen(canvas,'pointermove',move);
    listen(canvas,'lostpointercapture',()=>{drag=null});
    for(const btn of arrows){
      const dir=Number(btn.dataset.dir);
      listen(btn,'pointerdown',e=>{
        if(mode!=='running'||e.button!==0||!e.isPrimary)return;
        btn.setPointerCapture(e.pointerId);
        target=null;
        held={id:e.pointerId,dir,x};
        syncKeys();
      });
      const release=e=>{
        if(held?.id!==e.pointerId)return;
        if(e.type==='pointerup'&&Math.abs(x-held.x)<.058)x=clamp(held.x+dir*.058);
        held=null;syncKeys();
      };
      for(const event of ['pointerup','pointercancel','lostpointercapture'])listen(btn,event,release);
      listen(btn,'click',e=>{
        if(mode==='running' && e.detail===0){target=null;x=clamp(x+dir*.068)}
      });
    }
    listen(document,'keydown',e=>{
      if(e.ctrlKey||e.altKey||e.metaKey||e.isComposing||document.querySelector('dialog[open]'))return;
      if(e.key==='Escape'){
        if(!document.querySelector('#nav.open')){e.preventDefault();onExit()}
        return;
      }
      const themeButton=e.target.id==='theme-toggle';
      if(themeButton && e.code==='Space')return;
      if(!themeButton&&!deck.contains(e.target)&&!field.contains(e.target)&&e.target!==document.body)return;
      if(e.code==='Space' && e.target!==exit && e.target!==get('to-save')){
        e.preventDefault();if(!e.repeat)toggle();return;
      }
      if(mode!=='running')return;
      const key=e.key.toLowerCase();
      const dir=key==='arrowleft'||key==='a'?-1:key==='arrowright'||key==='d'?1:0;
      if(!dir)return;
      e.preventDefault();
      if(!e.repeat && !keys.has(e.code||key))x=clamp(x+dir*.018);
      target=null;keys.set(e.code||key,dir);syncKeys();
    });
    listen(window,'keyup',e=>{if(keys.delete(e.code||e.key.toLowerCase()))syncKeys()});
    listen(document,'focusin',e=>{
      if(e.target.id!=='theme-toggle'&&!deck.contains(e.target)&&!field.contains(e.target))pause();
    });
    listen(document,'ayun-themechange',()=>{
      night=isNight();
      icons.clear();
      if(!w||!h)return;
      window.paintBoltSky(skyCtx,w,h,night,wide?gameLime:null);
      draw();
    });
    listen(sprite,'load',draw);
    sprite.src=spriteURL;
    const observer=new ResizeObserver(resize);
    observer.observe(hero);
    observer.observe(deck.parentElement);
    resize();
    setMode('idle');
    focus();
    function destroy(retract){
      if(mode==='closed')return;
      cancelAnimationFrame(frame);mode='closed';
      events.abort();observer.disconnect();
      field.getAnimations().forEach(a=>a.cancel());
      intro.inert=false;
      home.classList.remove('is-playing');
      home.style.removeProperty('--deck-space');
      deck.hidden=true;
      field.hidden=true;
      if(retract&&!reduced.matches){
        // A short reverse wipe returns the LCD to its place on the console.
        const returnLayer=canvas.cloneNode();
        returnLayer.removeAttribute('id');
        returnLayer.setAttribute('aria-hidden','true');
        returnLayer.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;image-rendering:pixelated;z-index:3';
        lcdContext(returnLayer).drawImage(canvas,0,0);
        hero.appendChild(returnLayer);
        const anim=returnLayer.animate([{clipPath:fullFrame},{clipPath:lcdFrame(hero)}],
          {duration:300,easing:'cubic-bezier(.5,.04,.26,1)'});
        anim.onfinish=anim.oncancel=()=>returnLayer.remove();
      }
    }
    return {pause,refresh,focus,destroy};
  };
})();
