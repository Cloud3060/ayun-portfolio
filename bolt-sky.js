// Draw at the logical LCD resolution. Round every edge before painting so the
// skyline stays on the same pixel grid as the falling objects at any aspect.
window.paintBoltSky = function paintBoltSky(ctx, w, h, night = false, wideLime = null) {
  const round = Math.round;
  const tight = w < 250;
  const floor = h - Math.max(1, Math.floor(h * .03));
  const edge = x => Math.pow(Math.min(1, Math.abs(x / w * 2 - 1)), 2);
  let seed = 167;
  const roll = limit => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return Math.floor(seed / 4294967296 * limit);
  };
  function box(color, x, y, width = 1, height = 1) {
    ctx.fillStyle = color;
    ctx.fillRect(round(x), round(y), round(width), round(height));
  }
  function line(color, x, y, endX, endY, sag = 0) {
    const steps = Math.max(1, round(Math.max(Math.abs(endX-x), Math.abs(endY-y)) + sag * 2));
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      box(color, x + (endX-x)*u, y + (endY-y)*u + 4*sag*u*(1-u));
    }
  }
  ctx.save();
  box(night ? '#161935' : (wideLime || '#b8fa39'), 0, 0, w, h);
  const horizon = night
    ? [[.36,'#1b2042'],[.52,'#21294f'],[.64,'#2b3865'],[.73,'#394a7e'],[.81,'#52639b']]
    : wideLime
    ? [[.52,'color(display-p3 0.787 1 0.29)'],[.64,'color(display-p3 0.805 1 0.32)'],
       [.73,'color(display-p3 0.83 1 0.37)'],[.81,'color(display-p3 0.86 1 0.43)']]
    : [[.52,'#bbfb3e'],[.64,'#c0fc45'],[.73,'#c7fe52'],[.81,'#d0ff60']];
  for (const [at, tint] of horizon) {
    box(tint, 0, h*at, w, h);
  }
  // Quiet LCD ruling. Leave the HUD untouched.
  ctx.globalAlpha = .055;
  const grid = night ? '#acbdfd' : '#397526';
  for (let x = round(w/2) % 14; x < w; x += 14) box(grid, x, h*.15, 1, h);
  for (let y = round(h*.15); y < h; y += 14) box(grid, 0, y, w);
  ctx.globalAlpha = 1;

  function cloud(cx, cy, scale, mirror) {
    function band(color, x, y, width, height = 1) {
      box(color, cx + (mirror ? -x-width : x)*scale, cy+y*scale, width*scale, Math.max(1,height*scale));
    }
    const lit = night ? '#424f83' : wideLime ? 'color(display-p3 0.882 1 0.51)' : '#d4ff70';
    const base = night ? '#313c6b' : wideLime ? 'color(display-p3 0.841 1 0.406)' : '#c9fd5c';
    band(base, -38, -1, 66, 2);
    band(base, -30, -3, 54, 3);
    band(base, -24, -5, 18, 3);
    band(base, -19, -7, 12, 3);
    band(base, -10, -6, 26, 5);
    band(base, -5, -10, 18, 6);
    band(lit, -2, -12, 10, 2);
    band(lit, -5, -10, 7, 2);
    band(lit, -10, -7, 6, 2);
    band(lit, -19, -7, 8);
    band(lit, -30, -3, 9);
    band(lit, -26, 1, 19);
    band(base, 31, 0, 6);
    band(base, -17, 4, 17);
  }
  cloud(w*.084, h*.39, tight ? .52 : .92, false);
  cloud(w*.93, h*.295, tight ? .56 : 1.07, true);
  cloud(w*.865, h*.64, tight ? .43 : .68, false);
  if (w > 520) cloud(w*.227, h*.682, .63, true);
  const star = night ? '#b5cff9' : '#e5ff91';
  for (const [u,v,r] of [[.055,.23,1],[.254,.29,2],[.377,.675,1],[.746,.21,1],[.92,.481,2],[.71,.602,1],[.108,.612,2]]) {
    const x = round(u*w), y = round(v*h), size = tight ? 1 : r;
    box(star,x-size,y,2*size+1);
    box(star,x,y-size,1,2*size+1);
    if (size === 2) box(night ? '#8999df' : '#d8ff79',x+5,y-4);
  }
  // Keep the terrain seed identical when switching themes mid-round.
  if (night) for (let i = 0; i < w / 14; i++) {
    box(i % 3 ? '#697abe' : '#acbdfd', (i*71+23)%w, h*(.18+((i*37)%52)/100));
  }

  // Layered foothills. The ridge and its lit facets share a broken contour.
  function ridge(level, lift, span, amplitude, body, light) {
    let start = -roll(span);
    while (start < w) {
      const run = span + roll(round(span*.82));
      const peak = start + round(run * (.28 + roll(37)/100));
      const rise = h * amplitude * (.6 + roll(40)/100);
      for (let x = start; x < start + run; x++) {
        const t = x <= peak ? (x-start)/(peak-start) : (start+run-x)/(start+run-peak);
        const y = round(h*(level - lift*edge(x)) - rise*t + Math.sin(x*.41) * .86 + Math.sin(x*.16)*1.3);
        box(body, x, y, 1, h-y);
        if (x <= peak && t > .22) {
          const flank = 1 + Math.floor((1+Math.cos(x*.47)) * t * rise*.21);
          box(light, x, y, 1, flank);
        }
      }
      start += run;
    }
  }
  ridge(.872,.082, tight ? 24 : 40,.064,night ? '#2a3363' : '#afe645',night ? '#475789' : '#b8ec4b');
  ridge(.91,.084, tight ? 19 : 32,.054,night ? '#20294f' : '#a5df3c',night ? '#333e6f' : '#ace344');

  // Far neighbourhood, then nearer roofs with tiny water tanks and antennae.
  const distant = night ? '#1b2142' : '#99d73c', glint = night ? '#6877ae' : '#b8e94a';
  for (let x = -2; x < w;) {
    const bw = 4 + roll(10);
    const y = round(h*(.932 - .075*edge(x)))-roll(11);
    box(distant, x,y,bw,h-y);
    if (roll(3) === 0) box(distant,x+1,y-3,bw-2,3);
    for (let v = y+3; v < floor; v += 4) box(glint,x+1,v,2);
    x += bw + roll(3);
  }
  const faces = night ? ['#171b35','#1e2545'] : ['#8bc939','#80be38'];
  const side = night ? '#10142c' : '#74b33c', trim = night ? '#465487' : '#b0e34c';
  const dim = night ? '#414f7d' : '#a6da47', lit = night ? '#ffd97e' : '#c9f75a';
  for (let x = -5; x < w;) {
    const bw = 10 + roll(15);
    const y = round(h*(.96 - .064*edge(x))) - roll(round(.085*h));
    const shade = faces[roll(2)];
    box(shade,x,y,bw,h-y);
    box(side,x+bw-4,y,4,h-y);
    box(side,x-1,y,bw+2,2);
    box(trim,x,y+2,bw-4);
    if (roll(3) === 0) {
      box(side,x+2,y-4,6,4);
      box(side,x+4,y-10,1,6);
      box(side,x+2,y-8,5);
    } else if (bw > 18) {
      box(shade,x+3,y-5,8,5);
      box(side,x+2,y-6,10);
      box(side,x+11,y-5,2,5);
    }
    for (let v = y+5; v < floor; v += 5) {
      for (let u = x+2; u < x+bw-5; u+=4) {
        if (roll(5)) box(roll(3) ? dim : lit,u,v,2,2);
      }
    }
    x += bw + roll(3);
  }

  // Power pylons at the margins, where they don't interrupt the play field.
  const wire = night ? '#111531' : '#659f38', steel = night ? '#0c1024' : '#5e9836';
  function pylon(cx, top, size, sign) {
    const end = cx + sign * Math.min(round(w*.24),98);
    const post = round(h*.895);
    const inset = Math.max(3,round(size*.17));
    const shoulder = top + round(size*.36);
    const foot = top + size;
    line(wire,cx,top+5,end,post,round(size*.22));
    line(wire,cx,top+10,end,post+4,round(size*.22));
    line(wire,cx,top+7,cx-sign*50,top+1,7);
    line(wire,cx,top+12,cx-sign*50,top+6,7);
    box(steel,end-1,post-3,2,floor-post+3);
    box(steel,end-4,post,8);
    for (const side of [-1,1]) {
      line(steel,cx,top,cx+side*2,shoulder);
      line(steel,cx+side*2,shoulder,cx+side*inset,foot);
      const mid = round((shoulder+foot)*.5);
      const half = round((2+inset)*.5);
      line(steel,cx+side*2,shoulder,cx-side*half,mid);
      line(steel,cx-side*half,mid,cx+side*inset,foot);
    }
    box(steel,cx-inset,top+5,inset*2+1);
    box(steel,cx-inset-2,top+10,inset*2+5,2);
    box(steel,cx-inset-2,foot,inset*2+5,2);
  }
  pylon(round(w*.078),round(h*.728),round(h*.23),1);
  if (!tight) pylon(round(w*.945),round(h*.772),round(h*.19),-1);

  // Narrow dark lip under the playable area.
  box(night ? '#768fc1' : '#a5d94c', 0, floor-1, w);
  box(night ? '#0c1024' : '#163423', 0, floor, w, h-floor);
  for (let x = -2; x < w; x += 12) {
    box(night ? '#a7db65' : '#77ad3d', x+1, floor+1, 3);
    box(night ? '#48765e' : '#507f34', x, floor+2, 3);
  }
  ctx.restore();
};
