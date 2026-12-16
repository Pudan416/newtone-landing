// The original glass is the only photographic layer. All signal paths, including
// the words, are synthesized in canvas coordinates so they stay sharp on Retina.
(() => {
  const view = document.querySelector('#signal'), ctx = view.getContext('2d');
  const photo = document.querySelector('#reference'), toggle = document.querySelector('#motion');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const theme = matchMedia('(prefers-color-scheme: dark)');
  const darkColors = ['#ff6879','#ffae57','#48e7a3','#6c9fff','#be86ff'];
  const lightColors = ['#e52330','#c95902','#00834c','#174cef','#7f26d6'];
  const words = ['hide','your','words','from AI','transcription'];
  const TAU = 2*Math.PI;
  const peak = (x,width) => Math.exp(-((x/width)**2));
  const clamp = x => Math.max(0,Math.min(1,x));
  let mobile,W,H,scale,left,prism,outputs,glass,unit;
  let playing = !reduce.matches, visible = true, ready=false, clock=0, last=0, raf=0;

  function surface(w,h){
    const c=document.createElement('canvas');
    c.width=w; c.height=h;
    return c.getContext('2d');
  }
  // Read vertical spans from a local glyph mask once, never from the photo.
  function trace(str,x,y,size,width){
    const m=surface(1550,420);
    m.font='700 300px Arial,sans-serif';
    m.fillText(str,16,300,1510);
    const {data}=m.getImageData(0,0,1550,420);
    let first=1550,end=0;
    const cols=[];
    for(let i=0;i<1550;i++){
      const runs=[]; let inside=false;
      for(let j=0;j<420;j++){
        const solid=data[4*(j*1550+i)+3]>110;
        if(solid!==inside) runs.push(j);
        inside=solid;
      }
      if(runs.length){first=Math.min(first,i);end=i;}
      cols.push(runs);
    }
    // Fit the mobile wordmark with one scale for both axes.
    const glyphWidth = end - first;
    const fittedWidth = mobile ? Math.min(width, glyphWidth * size / 300) : width;
    const fittedSize = mobile ? fittedWidth * 300 / glyphWidth : size;
    const pitch = fittedSize * (mobile ? .035 : .032);
    const count = Math.round(fittedWidth / pitch);
    const stripes = [];
    const glyphY = row => (row - 300) * fittedSize / 300 + fittedSize * .33;
    for (let i = 0; i < count; i++) {
      const u = (i + .5) / count;
      const bands = cols[Math.round(first + glyphWidth * u)];
      for (let k = 0; k < bands.length; k += 2) {
        const top = glyphY(bands[k]);
        const bottom = glyphY(bands[k + 1]);
        const halfHeight = (bottom - top) * .5;
        stripes.push([u * fittedWidth, top + halfHeight, halfHeight]);
      }
    }
    return { x, y, width: fittedWidth, stripes, pitch: fittedWidth / count };
  }
  // Each short oscillation tapers at both ends. The passing pressure envelope
  // changes amplitude and phase locally without displacing the word as a whole.
  function lettering(word,head,t,color){
    const {x,y,width,stripes,pitch}=word;
    ctx.fillStyle=color;
    ctx.beginPath();
    for(const [u,v,h] of stripes){
      const pulse=peak(head-x-u,65*unit);
      const phase=.115*u/unit-t*6;
      const X=x+u+pitch*(.08+.10*pulse)*Math.sin(phase);
      const Y=y+v+unit*(.25+3.2*pulse)*Math.sin(phase*.72);
      const a=h*(1+.032*Math.sin(phase)+.28*pulse);
      const thick=pitch*(.61+.11*pulse+.018*Math.cos(phase));
      ctx.moveTo(X,Y-a);
      ctx.bezierCurveTo(X+thick,Y-a*.84,X+thick,Y+a*.84,X,Y+a);
      ctx.bezierCurveTo(X-thick,Y+a*.84,X-thick,Y-a*.84,X,Y-a);
    }
    ctx.fill();
  }
  function line(x0,y0,x1,y1,color,stroke){
    ctx.strokeStyle=color;ctx.lineWidth=stroke;ctx.beginPath();ctx.moveTo(x0,y0);
    ctx.lineTo(x1,y1);ctx.stroke();
  }
  // A travelling packet over a quiet speech-like carrier, tapered at joins.
  function wave(x0,y0,x1,y1,head,t,k,color,amp){
    const dx=x1-x0,dy=y1-y0;
    const samples=Math.ceil(dx/(unit*.95));
    ctx.beginPath();ctx.moveTo(x0,y0);
    for(let i=1;i<=samples;i++){
      const p=i/samples,x=x0+p*dx;
      const v=(x-head)/unit, phase=(x/unit-t*58)*.53+k*2.34;
      const f=(x-x0)/unit;
      let env=.06+.66*peak(p-.34,.108)+.46*peak(p-.68,.092);
      if(dy)env=.03+.62*peak(p-.83,.1);
      if(k===0)env=.075+.49*peak(p-.48,.19)+.33*peak(p-.74,.10);
      const energy=.78+.22*Math.cos(f*.054-t*2+k)+.12*Math.sin(f*.088-t*3);
      const packet=peak(v,31)+.53*peak(v+54,24);
      const edge=clamp(Math.min(p,1-p)*10);
      const a=amp*(env*energy+packet*.82)*edge;
      const Y=y0+dy*p+a*(.83*Math.sin(phase)+.17*Math.sin(phase*1.68));
      ctx.lineTo(x,Y);
    }
    ctx.strokeStyle=color;ctx.lineWidth=unit*(k===0?2.65:2.85);ctx.stroke();
  }
  function glow(x,y,r,c){
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,c);g.addColorStop(1,c.slice(0,7)+'00');
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  function spark(x,y,c,s){
    glow(x,y,31*s,c+'51');glow(x,y,12*s,c+'ea');
    ctx.beginPath();ctx.arc(x,y,3*s,0,TAU);ctx.fillStyle='#fff';ctx.fill();
  }
  function travel(ax,ay,bx,by,pos,c,strength){
    const length=Math.hypot(bx-ax,by-ay);
    const distance=(pos-ax)/(bx-ax)*length;
    if(distance<-14*unit||distance>length+73*unit)return;
    ctx.save();
    ctx.translate(ax,ay);ctx.rotate(Math.atan2(by-ay,bx-ax));
    const lo=Math.max(0,distance-73*unit), hi=Math.min(length,distance+14*unit);
    ctx.beginPath();ctx.moveTo(lo,0);
    for(let d=lo;d<=hi;d+=unit*.65){
      const v=(d-distance)/unit;
      const envelope=(peak(v+12,12)+.46*peak(v+38,10))*clamp(d/14)*clamp((length-d)/14);
      ctx.lineTo(d,Math.sin(v*.68)*envelope*unit*strength);
    }
    ctx.lineWidth=2.5*unit;ctx.strokeStyle=c;ctx.stroke();
    ctx.restore();
  }
  function glassLayer(){
    // Clip to the glass and its original shadow, omitting the raster sound rays.
    const g=surface(600,460);
    g.translate(-545,-215);
    g.beginPath();
    for(const [x,y] of [[684,529],[750,409],[751,404],[832,260],[882,299],[946,406],[1009,501],[981,527],[1030,549],[1080,615],[1080,670],[547,670],[547,536]])g.lineTo(x,y);
    g.closePath();
    if (!theme.matches) g.clip();
    g.drawImage(photo,0,0,1882,836);
    if (theme.matches) {
      // Turn the white studio backdrop into black for additive blending.
      // Preserve the original glass facets and tint their reflections blue.
      g.globalCompositeOperation='difference';
      g.fillStyle='#fff';
      g.fillRect(545,215,600,460);
      g.globalCompositeOperation='color';
      g.fillStyle='#819fdb';
      g.fillRect(545,215,600,460);
      g.globalCompositeOperation='screen';
      g.drawImage(g.canvas,545,215);
      // Mask once after compositing so antialiased edges don't catch the glow.
      g.globalCompositeOperation='destination-in';
      g.fill();
    }
    g.globalCompositeOperation='destination-in';
    const fade=g.createRadialGradient(841,456,198,841,456,284);
    fade.addColorStop(0,'#000');fade.addColorStop(1,'#0000');
    g.fillStyle=fade;g.fillRect(545,215,600,460);
    const edge=g.createLinearGradient(0,534,0,667);
    edge.addColorStop(0,'#000');edge.addColorStop(1,'#0000');
    g.fillStyle=edge;g.fillRect(545,215,600,460);
    return g.canvas;
  }
  function layout(){
    const box=view.getBoundingClientRect();
    if(!box.width)return;
    mobile=matchMedia('(max-width:740px)').matches;
    W=mobile?720:1882;H=mobile?365:600;
    unit=mobile?.66:1;
    const dpr=Math.min(3,Math.max(1.5,devicePixelRatio));
    view.width=Math.round(box.width*dpr);view.height=Math.round(box.height*dpr);
    scale=view.width/W;
    ctx.setTransform(scale,0,0,view.height/H,0,0);
    ctx.lineCap='round';ctx.lineJoin='round';
    if (mobile) {
      left = trace('NewTone', 22, 176, 70, 252);
      prism = { x: 414, y: 176, s: .62 };
      outputs = words.map((_, i) => ({ y: prism.y + (i - 2) * 38 }));
    } else {
      left = trace('NewTone', 157, 299, 142, 478);
      prism = { x: 945, y: 299, s: 1 };
      const widths = [181, 182, 244, 287, 476];
      outputs = words.map((word, i) => trace(word, 1160, prism.y + (i - 2) * 103, 92, widths[i]));
    }
    paint();
  }
  function paint(){
    const dark = theme.matches;
    const ink = dark ? '#e7f1ff' : '#0b1830';
    const colors = dark ? darkColors : lightColors;
    const {x,y,s}=prism;
    const enter=x-195*s;
    const duration=mobile?3.6:4.65;
    const t=clock;
    const head=(t%duration)/duration*(W+(mobile?116:230))-(mobile?42:85);
    ctx.clearRect(0,0,W,H);
    const end=left.x+left.width;
    wave(0,left.y,left.x,left.y,head,t,0,ink,mobile?13:38);
    lettering(left,head,t,ink);
    wave(end,left.y,enter,y,head,t,0,ink,mobile?13:32);
    travel(left.x,left.y,end,left.y,head,'#315dce9c',11);
    if(head>0&&head<enter)spark(head,y,'#5277db',unit);
    if (dark) {
      ctx.save();
      ctx.globalCompositeOperation='screen';
      glow(x-102*s,y,224*s,'#2251a043');
    }
    ctx.drawImage(glass,x-400*s,y-191*s,600*s,460*s);
    if (dark) {
      ctx.restore();
      line(enter,y,x,y,'#b6e2ff',2.6*s);
      glow(enter,y,26*s,'#8cd4ffbf');
      glow(x,y,52*s,'#879affae');
    }
    // The packet crosses the optical path, then disperses at the exit face.
    const intensity=peak(head-x,85*s);
    if(head>enter-40*s&&head<x+40*s){
      ctx.save();
      ctx.beginPath();ctx.rect(enter,y-40*s,x-enter,80*s);ctx.clip();
      const shine=ctx.createLinearGradient(head-90*s,0,head+12*s,0);
      shine.addColorStop(0,'#5488ff00');shine.addColorStop(.8,'#478cff');shine.addColorStop(1,'#fff');
      line(Math.max(enter,head-90*s),y,Math.min(x,head+12*s),y,shine,4*s);
      travel(enter,y,x,y,head,'#2c6bff',15);
      glow(head,y,40*s,'#409affbd');glow(head,y,19*s,'#ffffff');
      ctx.restore();
    }
    ctx.save();ctx.globalAlpha=intensity;
    glow(x-15*s,y,94*s,'#9c75ff78');glow(x-44*s,y+113*s,91*s,'#46cfff59');
    ctx.restore();
    for(let i=0;i<5;i++){
      const w=outputs[i], color=colors[i];
      const bend=mobile?483:w.x-63;
      const delay=(Math.hypot(bend-x,w.y-y)-(bend-x))*.45;
      const headX=head-clamp((head-x)/(bend-x))*delay;
      line(x,y,bend,w.y,color,2.35*unit);
      travel(x,y,bend,w.y,headX,color,10);
      if (mobile) {
        const amplitude = (40 + i % 3 * 5) * unit;
        wave(bend,w.y,W,w.y,headX,t,i+1,color,amplitude);
      } else {
        const start = w.x + w.width;
        wave(bend,w.y,w.x,w.y,headX,t,i+1,color,23*unit);
        lettering(w,headX,t,color);
        travel(w.x,w.y,start,w.y,headX,color+'88',7);
        wave(start,w.y,W,w.y,headX,t,i+3,color,33*unit);
      }
      if(headX>x&&headX<W){
        const ypos=y+(w.y-y)*clamp((headX-x)/(bend-x));
        spark(headX,ypos,color,unit*1.2);
      }
    }
    glow(x,y,(17+29*intensity)*s,'#ffffff');
  }
  function tick(now){
    if(last)clock+=Math.min((now-last)/1000,.06);
    last=now;paint();raf=requestAnimationFrame(tick);
  }
  function sync(){
    cancelAnimationFrame(raf);last=0;
    toggle.querySelector('use').setAttribute('href',playing?'#pause':'#play');
    toggle.setAttribute('aria-label',playing?'Pause animation':'Play animation');
    if(ready&&playing&&visible&&!document.hidden)raf=requestAnimationFrame(tick);
  }
  function init(){
    if(ready||!photo.naturalWidth)return;
    glass=glassLayer();layout();ready=true;
    theme.addEventListener('change', () => {
      glass = glassLayer();
      paint();
    });
    toggle.hidden=false;
    new ResizeObserver(layout).observe(view.parentElement);
    new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync()}).observe(view);
    toggle.onclick=()=>{playing=!playing;sync()};
    view.onclick=()=>{clock=.23;playing=true;sync();paint()};
    document.addEventListener('visibilitychange',sync);
    reduce.addEventListener('change',()=>{playing=!reduce.matches;sync()});
    sync();
  }
  if(photo.complete)init();else photo.addEventListener('load',init,{once:true});
})();
