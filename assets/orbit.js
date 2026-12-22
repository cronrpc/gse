/* A stack of curved page sections. Every chapter gets one interval on the spine. */
(() => {
  'use strict';
  const canvas = document.querySelector('#orbit');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const tau = Math.PI * 2;
  const {sin, cos, abs, pow, hypot, min, max} = Math;
  function unit([x, y, z]) {
    const n = hypot(x, y, z);
    return [x/n, y/n, z/n];
  }
  function cross([x, y, z], [a, b, c]) {
    return [y*c - z*b, z*a - x*c, x*b - y*a];
  }
  function spine(t) {
    const x = sin(t) + 2 * sin(2*t), y = cos(t) - 2*cos(2*t), z = -sin(3*t);
    return [x, y, z];
  }
  function rot([x,y,z], a, b, c) {
    const u = y*cos(a) - z*sin(a), v = y*sin(a) + z*cos(a);
    const w = x*cos(b) - v*sin(b);
    return [w*cos(c) - u*sin(c), w*sin(c) + u*cos(c), x*sin(b) + v*cos(b)];
  }
  const durations = JSON.parse(canvas.dataset.times || '[]');
  const total = durations.reduce((sum,v)=>sum+v,0);
  const pages = [], steps = 40;
  const signed = (v) => Math.sign(v)*pow(abs(v),.8);
  let start = 0;
  for (const duration of durations) {
    const count = Math.round(duration/345);
    for (let i=0; i<count; i++) {
    const t = tau * (start + i*duration/count)/total;
    const origin = spine(t);
    const tangent = unit(spine(t+.0001).map((v, j) => v - origin[j]));
    const frame = unit(cross(tangent, [0,0,1]));
    const up = cross(frame, tangent);
    const roll = .5*t + 1.2*sin(3*t) + 1.05;
    const ring = [];
    for (let k=0; k<steps; k++) {
      const u = tau*k/steps;
      const a = .8 * (1+.24*cos(4*t)) * signed(cos(u)), b = .64 * (1+.22*sin(5*t)) * signed(sin(u));
      const ax = a*cos(roll)-b*sin(roll), ay = b*cos(roll)+a*sin(roll);
      ring.push(origin.map((v,j) => v + ax * frame[j] + ay * up[j]));
    }
    pages.push({i, ring, origin});
    }
    start += duration;
  }
  const blend = (a,b,t) => a.map((v,i) => Math.round(v+(b[i]-v)*t));
  const color = (a) => 'rgb('+ a.join(',') + ')';
  const emerald = [34, 243, 199], lemon = [228, 255, 109], dark = [5,37,31];
  function draw(x=0, y=0) {
    if (!canvas.clientWidth) return;
    const dpr = min(2.5, devicePixelRatio || 1) * 1.1;
    const width = canvas.clientWidth, height = canvas.clientHeight;
    const ratio = min(width/600, height/410);
    if (canvas.width !== Math.round(width*dpr) || canvas.height !== Math.round(height*dpr)) {
      canvas.width = Math.round(width*dpr);
      canvas.height = Math.round(height*dpr);
    }
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,width,height);
    ctx.translate(width*.5, height*.5);
    ctx.scale(ratio,ratio);
    const turn = (vec) => rot(vec,.07 + y*.14, .04 + x*.23, .23 + x*.11);
    const project = p => [p[0]*77*(1+p[2]*.03), p[1]*48*(1+p[2]*.03)];
    const stack = pages.map((p) => ({...p, center:turn(p.origin)}));
    stack.sort((a,b) => a.center[2] - b.center[2]);
    for (const p of stack) {
      const depth = min(1,max(0,(p.center[2]+2.4)/4.8));
      const shade = min(1,max(0, .44 + .25*p.center[2] - .08*p.center[0]));
      const hue = blend(emerald, lemon, shade);
      const points = p.ring.map(pt => project(turn(pt)));
      ctx.beginPath();
      for (const [a,b] of points) ctx.lineTo(a,b);
      ctx.closePath();
      ctx.fillStyle = color(blend(dark,hue,.04 + .12*depth));
      ctx.fill();
      ctx.strokeStyle = color(blend(dark,hue,.56 + .44*depth));
      ctx.lineWidth = p.i === 0 ? 2.25 : 1.3;
      ctx.stroke();
    }
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let x=0, y=0, sx=0, sy=0, raf;
  function frame(){
    raf = 0;
    sx += (x - sx)*.11;
    sy += (y - sy)*.11;
    draw(sx,sy);
    if (hypot(x-sx,y-sy) > .002) raf = requestAnimationFrame(frame);
  }
  function tilt(a,b) {
    if (reduced.matches) return;
    x=a; y=b;
    if (!raf) raf = requestAnimationFrame(frame);
  }
  canvas.addEventListener('pointermove', e => {
    if(e.pointerType==='mouse') tilt(e.offsetX/canvas.clientWidth*2-1,e.offsetY/canvas.clientHeight*2-1);
  });
  canvas.addEventListener('pointerleave', () => tilt(0,0));
  new ResizeObserver(() => draw(sx,sy)).observe(canvas);
  draw();
})();
