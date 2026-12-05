/* Signals ahead: an illustration only. This file does not use research data,
   fetch resources, mutate charts or control any analysis UI. */
(() => {
  "use strict";
  const figure = document.querySelector(".atlas-figure");
  if (!figure) return;
  const canvas = figure.querySelector("canvas");
  const ctx = canvas?.getContext("2d", {alpha:true});
  if (!ctx) return;
  const viewport = figure.querySelector(".atlas-view");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const fine = matchMedia("(hover:hover) and (pointer:fine)");
  const atop = document.querySelector(".topbar");
  const sections = [...document.querySelectorAll(".nav a[href^='#']")].map(link => ({
    link, section:document.querySelector(link.hash === "#forecast-section" ? "#filters" : link.hash),
  })).filter(({section})=>section);
  const lerp = (a,b,t) => a+(b-a)*t;
  const smooth = t => t*t*(3-2*t);
  const clamp = (x,l=0,h=1) => Math.min(h,Math.max(l,x));
  const n = 30;
  const cycle = 6800; // Preserve the same choreography at 1.5× speed.
  const ease = (a,b,t) => smooth(clamp((t-a)/(b-a)));
  const entrance = new Set();
  function enter() {
    if (motion.matches || !Element.prototype.animate || scrollY > 20 || location.hash) return;
    const reveal = (element, frames, duration, delay) => {
      if (!element) return;
      const effect = element.animate(frames,{duration,delay,easing:"cubic-bezier(.22,1,.36,1)",fill:"backwards"});
      entrance.add(effect);
      effect.finished.then(() => entrance.delete(effect),() => entrance.delete(effect));
    };
    document.querySelectorAll(".atlas-line > *").forEach((line,i) => {
      reveal(line,[{transform:"translateY(112%)"},{transform:"none"}],720,65+i*118);
    });
    reveal(document.querySelector(".atlas-brief"),[{opacity:0,transform:"translateY(12px)"},{opacity:1,transform:"none"}],660,280);
  }
  const cells = [];
  const colors = {
    moss:{base:[34,52,46], high:[192,206,162], west:[67,90,72], east:[44,67,59], ink:"167,182,156"},
    fire:{base:[52,33,28], high:[244,147,106], west:[123,66,50], east:[66,43,36], ink:"241,153,120"},
  };
  const color = (a,b,t) => "rgb("+a.map((v,i)=>Math.round(lerp(v,b[i],t))).join(",")+")";
  for(const c of Object.values(colors)){
    const ramp=(target,scale=1)=>Array.from({length:129},(_,i)=>color(c.base,target,i/128*scale));
    c.top=ramp(c.high); c.left=ramp(c.west,.96); c.right=ramp(c.east,.86);
    c.heavy="rgba("+c.ink+",.23)"; c.light="rgba("+c.ink+",.13)";
  }
  function weight(u,v){
    const r = Math.hypot(u*.96,v*1.04);
    const plaza = Math.exp(-((u+.08)**2+(v-.04)**2)*17);
    const ring = Math.exp(-((r-.55)**2)*15)*(.34+.23*Math.sin(7*u-5*v)**2);
    const outer = .26*Math.exp(-((u-.50)**2+(v+.48)**2)*24)
                + .27*Math.exp(-((u+.47)**2+(v-.45)**2)*27);
    const ridge = .34*Math.exp(-((u*.64+v*.44+.14)**2)*25)*Math.exp(-((u-v)**2)*1.1);
    const grain = (Math.sin(u*47+v*8)*Math.cos(v*34-u*8)+1)*.031;
    const street = .12*Math.abs(Math.cos((u+.13)*21)*Math.sin((v+.31)*17))**16;
    return clamp((plaza*.61+ring+outer+ridge+grain-street)*.88);
  }
  for(let v=0;v<n;v++) for(let u=0;u<n;u++){
    const i=u+.5-n/2,j=v+.5-n/2;
    const value=weight(i/15,j/15);
    const future=clamp(weight((i-1.2)/15,(j+.7)/15)*.86
      +.21*Math.exp(-((i-4)**2+(j+2)**2)/50));
    cells.push({i:i-.5,j:j-.5,value,future});
  }
  cells.sort((a,b)=>(a.i+a.j)-(b.i+b.j));

  let width=1,height=1,dpr=1,raf=0,inFrame=true,navRAF=0,active=null;
  let phase=0, last=0, needsPaint=true;
  let aimX=0,aimY=0,tiltX=0,tiltY=0,aimScan=-22,scan=-22;
  function resize(){
    const box=viewport.getBoundingClientRect();
    width=Math.max(1,box.width); height=Math.max(1,box.height);
    dpr=Math.min(devicePixelRatio||1,1.65);
    canvas.width=Math.round(width*dpr); canvas.height=Math.round(height*dpr);
    needsPaint=true; request();
  }
  function poly(xy,fill,stroke,lw=.45){
    ctx.beginPath(); ctx.moveTo(...xy[0]); for(let i=1;i<xy.length;i++)ctx.lineTo(...xy[i]); ctx.closePath();
    if(fill){ctx.fillStyle=fill;ctx.fill();}
    if(stroke){ctx.lineWidth=lw;ctx.strokeStyle=stroke;ctx.stroke();}
  }
  function path(xy,s,lw=.6,dash=[]){
    ctx.beginPath();ctx.moveTo(...xy[0]);for(let i=1;i<xy.length;i++)ctx.lineTo(...xy[i]);
    ctx.strokeStyle=s;ctx.lineWidth=lw;ctx.setLineDash(dash);ctx.stroke();ctx.setLineDash([]);
  }
  function label(text,x,y,opacity=1,align="left"){
    ctx.font="10px 'IBM Plex Mono Atlas', monospace";ctx.textAlign=align;ctx.fillStyle="rgba(230,224,207,"+opacity+")";
    ctx.fillText(text,x,y);
  }
  function drawPlate({cx,cy,scale,amp,tone,alpha,transfer,split,band,energy,orbit}){
    if(alpha<=.015)return;
    const c=colors[tone];
    ctx.save();ctx.globalAlpha=alpha;
    const projection=(i,j,z=0)=>[cx+(i-j)*scale*.83+(i+j)*tiltX*.30,
                                cy+(i+j)*scale*.365-z+(i-j)*tiltY*.47];
    const edge=[[-15,-15],[15,-15],[15,15],[-15,15]];
    const corners=edge.map(([i,j])=>projection(i,j,0));
    const rear=edge.map(([i,j])=>projection(i,j,-scale*.37));
    poly([corners[2],corners[3],rear[3],rear[2]],tone==="fire"?"#533429":"#293d36","rgba("+c.ink+",.47)");
    poly([corners[1],corners[2],rear[2],rear[1]],tone==="fire"?"#382623":"#1e302a","rgba("+c.ink+",.47)");
    poly(corners,color(c.base,c.high,.07),"rgba("+c.ink+",.76)",.85);
    for(let i=-15;i<=15;i+=3){
      path([projection(i,-15),projection(i,15)],"rgba("+c.ink+",.125)");
      path([projection(-15,i),projection(15,i)],"rgba("+c.ink+",.125)");
    }
    for(const cell of cells){
      const p=transfer?cell.future:cell.value;
      const bay=lerp(.11,.13,split);
      const pass=Math.exp(-((cell.i + .19*cell.j-band)**2)/13)*energy;
      const pointer=clamp(1-Math.abs(cell.i-scan)*.36);
      const lift=1+pass*.23+Math.sin(cell.i*.19+cell.j*.12+orbit)*.045*energy;
      const boost=pass*.20+pointer*.115;
      const rise=(.045+p**2.12*5.1)*scale*amp*lift;
      const u=cell.i+.08,v=cell.j+.08,end=1-bay;
      const a=projection(u,v),b=projection(u+end,v),e=projection(u+end,v+end),d=projection(u,v+end);
      const aa=projection(u,v,rise),bb=projection(u+end,v,rise),ee=projection(u+end,v+end,rise),dd=projection(u,v+end,rise);
      const grain=.02*Math.sin(cell.i*23+cell.j*11);
      const lit=Math.round(clamp(.08+p*.88+grain+boost)*128);
      if(rise>scale*.23){
        poly([d,e,ee,dd],c.left[lit]);
        poly([b,e,ee,bb],c.right[lit]);
      }
      poly([aa,bb,ee,dd],c.top[lit],p>.48?c.heavy:c.light,.38);
    }
    ctx.restore();
    return {projection,corners};
  }
  function draw(){
    const t=phase/cycle;
    const reduced=motion.matches;
    // The same surface deforms, separates into matched plates, then re-registers.
    // A diagonal energy front arrives before the second plate, rather than switching artwork.
    const separation=reduced?0:ease(.20,.49,t)*(1-ease(.67,.96,t));
    const band=lerp(-23,23,ease(.025,.76,t));
    const energy=reduced?0:ease(.025,.14,t)*(1-ease(.70,.89,t));
    const orbit=t*Math.PI*2;
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
    const scale=Math.min(width/55.5,height/27);
    const cx=width*.51+tiltX*6;
    const cy=height*.51+tiltY*4;
    const xfade=separation;
    ctx.save();
    const backdrop=ctx.createRadialGradient(cx,cy,3,cx,cy,width*.48);
    backdrop.addColorStop(0,"rgba(121,85,66,.17)");backdrop.addColorStop(1,"rgba(121,85,66,0)");
    ctx.fillStyle=backdrop;ctx.fillRect(0,0,width,height);
    const thin="rgba(182,182,157,.245)";
    [width*.08,width*.92].forEach(x=>path([[x,height*.14],[x,height*.86]],thin,.7,[1,6]));
    path([[width*.05,height*.80],[width*.96,height*.80]],thin,.7,[2,5]);
    path([[width*.49,height*.15],[width*.49,height*.85]],"rgba(182,182,157,.15)",.7,[2,7]);
    [width*.08,width*.92].forEach(x=>{
      path([[x-5,height*.80],[x+5,height*.80]],"rgba(199,206,187,.6)");
      path([[x,height*.80-5],[x,height*.80+5]],"rgba(199,206,187,.6)");
    });
    ctx.restore();
    const plateScale=scale*lerp(1,.84,xfade);
    const lower=drawPlate({cx,cy:cy+height*.14*xfade,scale:plateScale,amp:lerp(.64,.41,xfade),
      tone:"fire",alpha:xfade,transfer:true,split:xfade,band:band-3,energy,orbit});
    const upper=drawPlate({cx:cx-width*.017*xfade,cy:cy-height*.15*xfade,scale:plateScale,
      amp:lerp(.92,.43,xfade),tone:"moss",alpha:1,transfer:false,split:xfade,band,energy,orbit});
    if(upper && xfade>.20){
      const a=upper.projection(13,-12,scale*.72);
      const x=width*.92;
      const opacity=ease(.20,.82,xfade);
      path([a,[x-22,a[1]-16],[x,a[1]-16]],"rgba(217,220,198,"+opacity*.50+")",.72);
      label("CONTEXT",x,a[1]-23,opacity*.86,"right");
    }
    if(lower && upper && xfade>.15){
      // Dashed survey registers make it clear these are matching areas,
      // not independent shapes switching in place.
      for(const [i,j] of [[-12,-12],[12,-12],[12,12],[-12,12]]) {
        path([upper.projection(i,j),lower.projection(i,j)],"rgba(208,184,150,"+(.38*xfade)+")",.8,[2,5]);
      }
    }
    if(lower && xfade>.51){
      const a=lower.projection(12,14,scale*.35);
      const x=width*.12;
      const opacity=ease(.51,.95,xfade);
      path([a,[x+24,a[1]+11],[x,a[1]+11]],"rgba(242,166,129,"+opacity*.62+")",.72);
      label("FORECAST",x,a[1]+26,opacity*.86);
    }
  }

  function request(){if(inFrame&&!document.hidden&&!raf)raf=requestAnimationFrame(tick);}
  function tick(now){
    raf=0;
    if(!inFrame||document.hidden){last=0;return;}
    const running=!motion.matches;
    const moving=running&&(phase/cycle>.025&&phase/cycle<.965);
    if(last&&now-last<32&&!needsPaint){if(running)request();return;}
    const delta=last?Math.min(now-last,70):0;
    last=now;
    if(running)phase=(phase+delta)%cycle;
    tiltX=running?lerp(tiltX,aimX,.19):0;
    tiltY=running?lerp(tiltY,aimY,.19):0;
    scan=running?lerp(scan,aimScan,.22):-22;
    const pointer=Math.abs(tiltX)+Math.abs(tiltY)+Math.abs(tiltX-aimX)+Math.abs(tiltY-aimY)+Math.abs(scan-aimScan);
    if(moving||needsPaint||pointer>.012){
      draw();
      needsPaint=false;
      if(figure.dataset.ready!=="true")figure.dataset.ready="true";
    }
    if(running)request(); else last=0;
  }
  function updateMotion(){
    if(motion.matches){phase=0; for(const effect of entrance)effect.cancel();}
    tiltX=tiltY=aimX=aimY=0;scan=aimScan=-22;last=0;
    needsPaint=true;request();
  }
  viewport.addEventListener("pointermove",event=>{
    if(!fine.matches||motion.matches||event.pointerType==="touch")return;
    const box=viewport.getBoundingClientRect(), x=clamp((event.clientX-box.left)/box.width), y=clamp((event.clientY-box.top)/box.height);
    aimX=(x-.5)*1.6;aimY=(y-.5)*1.35;aimScan=lerp(-17,16,x);
  },{passive:true});
  viewport.addEventListener("pointerleave",()=>{aimX=aimY=0;aimScan=-22;needsPaint=true;});
  motion.addEventListener?.("change",updateMotion);
  document.addEventListener("visibilitychange",()=>{last=0;needsPaint=true;request();});
  if("ResizeObserver" in window)new ResizeObserver(resize).observe(viewport);
  else addEventListener("resize",resize,{passive:true});
  if("IntersectionObserver" in window)new IntersectionObserver(([entry])=>{
    inFrame=entry.isIntersecting;
    if(inFrame){needsPaint=true;request();}else{last=0;}
  },{rootMargin:"36px"}).observe(viewport);
  function updateNav(){
    navRAF=0;
    const mark=Math.max((atop?.offsetHeight||0)+28,innerHeight*.31);
    const next=sections.filter(({section})=>section.getClientRects().length&&section.getBoundingClientRect().top<=mark).at(-1)?.link;
    if(next!==active){
      active?.removeAttribute("aria-current");next?.setAttribute("aria-current","location");active=next;
    }
  }
  function scheduleNav(){if(!navRAF)navRAF=requestAnimationFrame(updateNav);}
  addEventListener("scroll",scheduleNav,{passive:true});
  addEventListener("resize",scheduleNav,{passive:true});
  document.fonts?.ready.then(()=>{needsPaint=true;request();});
  resize();enter();updateMotion();scheduleNav();
})();
