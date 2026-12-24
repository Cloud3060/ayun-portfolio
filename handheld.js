// Inline console drawing with the avatar and its custom seal. Each mount owns its paint servers and animation names.
window.mountHandheld = function (host) {
  const key = 'hh-' + Math.random().toString(36).slice(2);
  const ink = 'var(--hh-ink,#131410)';
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 600 480');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', '机身印着雲字的复古掌机，绿色屏幕上飘着像素乌云和黄色闪电');
  svg.classList.add('hh-machine');
  const playable = host.classList.contains('arcade-trigger');
  // Build the LCD prompt from a 5 × 7 bitmap so it stays crisp on the tilted screen.
  function promptPixels() {
    const font = {
      P:[30,17,17,30,16,16,16], R:[30,17,17,30,20,18,17],
      E:[31,16,16,30,16,16,31], S:[15,16,16,14,1,1,30],
      T:[31,4,4,4,4,4,4], A:[14,17,17,31,17,17,17]
    };
    let d='', x=0;
    for(const c of 'PRESS START'){
      if(c===' '){x+=4;continue}
      font[c].forEach((row,y)=>{
        for(let i=0;i<5;i++)if(row & (16>>i)) d+='M'+(x+i)+' '+y+'h1v1h-1Z';
      });
      x+=6;
    }
    return '<g class="lcd-start" transform="translate(231 276) scale(2.44)" fill="#172813">'+
      '<path class="lcd-play" d="M-8 0h1v1h2v1h1v1h1v1h-1v1h-1v1h-2v1h-1Z"/><path d="'+d+'"/></g>';
  }
  svg.style.cssText = 'display:block;width:100%;height:100%;pointer-events:none;overflow:hidden';
  const use = (id, x = 0, y = 0, attr = '') =>
    `<use href="#${key}-${id}" x="${x}" y="${y}" ${attr}/>`;
  svg.innerHTML = `
  <style>
    .hh-machine .hh-cloud {animation:${key}-drift 4.8s steps(3,end) infinite}
    .hh-machine .hh-glint {transform-box:fill-box;transform-origin:center;animation:${key}-glint 3.2s steps(2) infinite}
    .hh-machine .hh-glint.late {animation-delay:-1.45s}
    @keyframes ${key}-drift {
      0%,18%,100%{transform:translateY(0)}
      47%,59%{transform:translateY(-5px)}
    }
    @keyframes ${key}-glint {
      0%,58%,100%{transform:scale(.65);opacity:.45}
      75%{transform:scale(1.15);opacity:1}
    }
    @media (prefers-reduced-motion: reduce){
      .hh-machine .hh-cloud,.hh-machine .hh-glint{animation:none}
    }
  </style>
  <defs>
    <pattern id="${key}-lines" width="4" height="4" patternUnits="userSpaceOnUse">
      <rect width="4" height=".9" opacity=".12" fill="#233c05"/>
    </pattern>
    <pattern id="${key}-dots" width="5" height="5" patternUnits="userSpaceOnUse">
      <circle cx="2.5" cy="2.5" r="1.3" fill="${ink}"/>
    </pattern>
    <path id="${key}-body" d="M87 79H514Q565 79 565 131V313Q565 380 497 380H103Q35 380 35 313V131Q35 79 87 79Z"/>
    <path id="${key}-base" d="M35 300V328Q35 395 103 395H497Q565 395 565 328V300Z"/>
    <path id="${key}-cross" d="M-13 -43H13V-13H43V13H13V43H-13V13H-43V-13H-13Z"/>
    <rect id="${key}-glass" x="178" y="125" width="244" height="186" rx="10"/>
    <clipPath id="${key}-crop">${use('glass')}</clipPath>
    <g id="${key}-screw" stroke-width="1.7">
      <circle r="6.3" cy="1.8" fill="white" stroke="none"/>
      <circle r="5.6" fill="var(--hh-screw,#b7b6a5)"/>
      <path d="M-2.5 2.5L2.5 -2.5" stroke-width="2.3"/>
    </g>
    <g id="${key}-action">
      <circle r="26" cy="3" fill="${ink}"/>
      <circle r="23" fill="#9c291e" stroke-width="3"/>
      <circle r="22" cy="-5" fill="#ff4934" stroke-width="3.2"/>
      <path d="M-16 -9Q-13 -21 0 -21" stroke="#ffafa0" stroke-width="3" fill="none"/>
    </g>
    <g id="${key}-pill" stroke-width="2.5">
      <rect width="46" height="13" x="-23" y="-4" rx="6.5" fill="${ink}"/>
      <rect width="44" height="11" x="-22" y="-7" rx="5.5" fill="var(--hh-pill,#686961)"/>
      <path d="M-16 -4H10" stroke-width="1.3" stroke="var(--hh-pill-light,#aaaca1)"/>
    </g>
    <path id="${key}-spark" d="M-2 -10H2V-2H10V2H2V10H-2V2H-10V-2H-2Z"/>
  </defs>
  <g transform="translate(300 238) rotate(-12) skewX(-4) translate(-300 -238)"
     stroke="${ink}" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round" fill="${ink}">
    <!-- Join the lower casing at the same tangents as the face. The hard
         shadow stays below it without a second contour along either side. -->
    ${use('base',0,7)}
    ${use('base',0,0,'fill="var(--hh-base,#919287)"')}
    <path d="M65 352H530L511 392H102Q79 392 67 382Z" fill="url(#${key}-dots)" stroke="none"/>
    <path d="M153 369V393M200 370V394M380 371V394M449 370V394" stroke-width="3"/>
    <rect x="73" y="68" width="87" height="32" rx="11" fill="var(--hh-shoulder,#45453e)"/>
    <rect x="440" y="68" width="87" height="32" rx="11" fill="var(--hh-shoulder,#45453e)"/>
    <path d="M89 73H143M455 73H510" stroke="var(--hh-keyline,#8e8e83)" stroke-width="2.5"/>
    ${use('body', 0, 0, 'fill="var(--hh-rim,#d6d4c1)"')}
    <path d="M87 82H513Q562 82 562 131V302Q562 367 496 367H104Q38 367 38 302V131Q38 82 87 82Z" fill="var(--hh-face,#f5f2df)" stroke="none"/>
    <path d="M43 227V135Q43 87 89 87H502" fill="none" stroke="var(--hh-top,#fffef8)" stroke-width="6"/>
    <path d="M47 328Q54 365 108 365H488" stroke-width="2" stroke="var(--hh-bottom,#e6e2ce)" fill="none"/>
    ${use('screw',67,111)}${use('screw',533,111)}${use('screw',72,339)}${use('screw',528,339)}
    <image class="hh-stamp" x="473" y="113" width="28" height="28" opacity=".8" href="assets/yun-stamp.svg"/>
    <!-- Graphite glass surround and the inset LCD. -->
    <rect x="153" y="101" width="294" height="233" rx="24" fill="var(--hh-frame,#393a34)"/>
    <path d="M161 143V128Q161 109 180 109H405" stroke="var(--hh-bevel,#76776d)" stroke-width="3" fill="none"/>
    <rect x="170" y="117" width="260" height="202" rx="15" fill="#11140d" stroke="var(--hh-screen-rim,#57594d)" stroke-width="2"/>
    ${use('glass',0,0,'fill="var(--lime, #b8fa39)" stroke="none"')}
    <g class="hh-lcd" clip-path="url(#${key}-crop)" stroke="none">
      <path d="M178 314V125H425V132H185V314Z" fill="#76af26"/>
      <path d="M126 312L245 122H276L157 312ZM311 312L430 122H490L371 312Z" fill="#efffc2" opacity=".25"/>
      <g class="hh-cloud">
        <image ${playable?'x="211" y="131" width="172" height="148"':'x="192" y="136" width="210" height="172"'} preserveAspectRatio="none" href="assets/storm-pixel.webp"/>
      </g>
      ${playable?promptPixels():''}
      <g fill="#36501b">
        ${use('spark',215,169,'class="hh-glint"')}
        ${use('spark',381,260,'class="hh-glint late"')}
        <path d="M203 192h5v5h-5zM375 153h6v6h-6zM397 236h5v5h-5zM218 262h5v5h-5z"/>
      </g>
      ${use('glass',0,0,`fill="url(#${key}-lines)"`)}
    </g>
    <!-- D-pad, status light and two recessed action buttons. -->
    <g transform="translate(95 220)">
      <circle cy="3" r="51" fill="var(--hh-well-edge,#fffef6)" stroke="none"/>
      <circle r="50" fill="var(--hh-well,#d0cebc)" stroke="var(--hh-recess,#afaE9f)" stroke-width="1.6"/>
      ${use('cross',0,3)}
      ${use('cross',0,-3,'fill="var(--hh-direction,#41433d)" stroke-width="3.5"')}
      <path d="M-39 -11H-9V-41H9M17 -11H39" fill="none" stroke="var(--hh-rim-light,#77796f)" stroke-width="2.3"/>
      <circle cy="-3" r="9" fill="var(--hh-pad,#292b25)" stroke-width="2"/>
      <path d="M-5 -30L0 -36L5 -30ZM-5 24L0 30L5 24ZM-27 -8L-33 -3L-27 2ZM27 -8L33 -3L27 2Z" stroke="none"/>
    </g>
    <circle cx="124" cy="113" r="6" fill="var(--lime, #b8fa39)" stroke-width="2.8"/>
    <path d="M114 305H77M114 313H77M114 321H77" stroke-width="3" stroke="var(--hh-grooves,#aaa99a)"/>
    <path d="M482 241L530 194" stroke="var(--hh-well-edge,#fffef6)" stroke-width="58"/>
    <path d="M482 237L530 190" stroke="var(--hh-button-well,#ccc9b3)" stroke-width="58"/>
    ${use('action',482,238)}${use('action',530,191)}
    <g transform="translate(491 309) rotate(-28)">
      ${[-24,-12,0,12,24].map(x=>`<path d="M${x} -16v32" stroke-width="6.5"/>`).join('')}
    </g>
    ${use('pill',266,352)}${use('pill',334,352)}
  </g>`;
  host.appendChild(svg);
  return () => svg.remove();
};
