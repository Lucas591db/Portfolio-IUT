// Faisceau de fibres autour d'un nœud de trèfle. Les filaments et les
// impulsions partagent les mêmes coordonnées en perspective.
window.createFibre = function (hero) {
  const canvas = hero.querySelector('.fibre')
  const base=canvas.querySelector('canvas')
  let ctx = base.getContext('2d')
  let overlay
  if (!ctx) return null
  const {sin, cos, min, max, exp, PI, sqrt} = Math
  const tau = 2*PI
  let seed = 1206
  function rand() {
    seed = (1664525*seed+1013904223) >>> 0
    return seed / 4294967296
  }
  function bloom(colour) {
    const tile = document.createElement('canvas')
    tile.width = tile.height = 96
    const c = tile.getContext('2d')
    const g = c.createRadialGradient(48,48,0,48,48,48)
    for (const [pos,a] of [[0,1],[.09,.75],[.21,.38],[.48,.10],[1,0]]) {
      g.addColorStop(pos, 'rgba('+colour+','+a+')')
    }
    c.fillStyle = g
    c.fillRect(0,0,96,96)
    return tile
  }
  const blue = bloom('34,92,255'), violet = bloom('138,55,255')
  const ice = bloom('106,203,255'), pearl = bloom('230,221,255')
  const small = matchMedia('(max-width:700px)')
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  const strands = Array.from({length:156}, (_,i) => ({
    a:rand()*tau, radius:(i%11===0 ? 1.65 : 1)*sqrt(rand()),
    light:rand()**3, offset:rand(), speed:.034+rand()*.05, phase:rand()*tau
  }))
  const dust = Array.from({length:440}, () => [rand(),rand(),rand(),rand()])
  // En rendu logiciel, garder la projection comme fond et ne recalculer
  // que les impulsions. Le défilement et le pointeur pilotent encore la vue.
  const trails=[]
  let cached=false, samples=0, slow=0
  let frame=0, last=0, t=0, w,h,size, ratio, px=0, py=0, x=0, y=0, burst=0
  let live=false, visible=false, paused=still.matches, progress=0
  const steps=192
  const path = new Float32Array((steps+1)*3)
  // Pré-calculer la courbe et le repère local des brins une seule fois.
  const spine = Array.from({length:steps+1},(_,i) => {
    const u=tau*i/steps, a=2*u, b=3*u+.2
    const r=2.24+.89*cos(b)
    return {u, x:r*cos(a), y:r*sin(a), z:1.28*sin(b), dx:cos(a),dy:sin(a)}
  })
  function spot(sprite,x,y,r,alpha) {
    ctx.globalAlpha=min(1,alpha)
    ctx.drawImage(sprite,x-r,y-r,2*r,2*r)
  }
  function paint() {
    if(!size) return
    if(cached && trails.length) {
      ctx.setTransform(ratio,0,0,ratio,w*ratio*.5,h*ratio*.5)
      ctx.clearRect(-w/2,-h/2,w,h)
      ctx.globalCompositeOperation='lighter'
      canvas.style.transform='perspective(1000px) rotateY('+(x*12+progress*20)+'deg) rotateX('+(-y*12)+'deg) rotate('+(3*sin(t*.4)+progress*33)+'deg) scale('+(1+progress*.18)+')'
      for(const {track,offset,speed,light} of trails){
        const u=(offset+t*speed+progress*.17)%1*steps
        const k=Math.floor(u)*3,f=u%1
        const X=track[k]+f*(track[k+3]-track[k]), Y=track[k+1]+f*(track[k+4]-track[k+1])
        const power=max(.12,.6+.22*track[k+2])*(1+burst)
        const r=(.7+light*1.6)*min(1.4,size/84+.3)
        spot(X>0?violet:blue,X,Y,r*13,power*.85)
        spot(pearl,X,Y,r*4,power)
        spot(ice,X,Y,r*2,power)
      }
      return
    }
    const turn = .13+.24*sin(t*.4)+x*.45+progress*1.25
    const tilt = -.39+.18*sin(t*.53)+y*.38-progress*.5
    const roll = -.47+.12*sin(t*.34)+progress*.72
    const c=cos(turn),s=sin(turn), ct=cos(tilt),st=sin(tilt)
    const cr=cos(roll),sr=sin(roll)
    const zoom=size*(1+.16*progress+.03*burst)
    ctx.setTransform(ratio,0,0,ratio,w*ratio*.5,h*ratio*.5)
    ctx.clearRect(-w/2,-h/2,w,h)
    ctx.globalCompositeOperation='lighter'
    spot(blue,-size*.9,-size*.55,size*4.9,.26)
    spot(violet,size*1.2,size*.76,size*4.4,.23)
    for(const [a,b,d,f] of dust) {
      const X=(a-.5)*w+x*d*22, Y=(b-.5)*h+y*d*22+sin(t*.24+f*10)*6
      spot(f>.45 ? ice : violet,X,Y,.8+f**7*6,.15+d*.52)
    }
    const count=small.matches ? 94 : strands.length
    const density=156/count
    for(let i=0;i<count;i++) {
      const strand=strands[i], {light,phase,radius}=strand
      const angle=strand.a+t*.29
      for(let j=0;j<=steps;j++) {
        const p=spine[j], twist=angle+4*p.u+.52*sin(3*p.u+t*.44)
        const spread=radius*(.54+.17*sin(5*p.u+t*.54)+.06*cos(p.u*2+phase))
        const R=spread*cos(twist)
        const X=p.x+p.dx*R, Y=p.y+p.dy*R, Z=p.z+spread*sin(twist)
        const q=X*c-Z*s, z=X*s+Z*c, v=Y*ct-z*st, depth=Y*st+z*ct
        const scale=zoom*10/(10-depth)
        const k=3*j
        path[k]=(q*cr-v*sr)*scale
        path[k+1]=(q*sr+v*cr)*scale
        path[k+2]=depth
      }
      if(cached && i%2===0)trails.push({...strand,track:path.slice()})
      const cold=i%5!==0
      for(let j=0;j<steps;j+=12) {
        const mid=(j+6)*3
        const z=path[mid+2], lit=min(1,max(.08,.47+.27*z))
        const side=path[mid]/size+sin(phase)*.72
        const tint= side<-.6 ? (cold?'#428aff':'#94ecff') : side>.75 ?
          (cold?'#8860ff':'#f1a4ff') : (cold?'#4064ff':'#89cdff')
        ctx.strokeStyle=tint
        ctx.globalAlpha=min(1,(.11+.53*light)*lit*density)
        ctx.lineWidth=(.48+light*.81)*min(1.3,size/82+.32)
        ctx.beginPath()
        ctx.moveTo(path[j*3],path[j*3+1])
        for(let k=j*3+3;k<=(j+12)*3;k+=3)ctx.lineTo(path[k],path[k+1])
        ctx.stroke()
        if(i%10===0)spot(side>0?violet:blue,path[mid],path[mid+1],size*.86,lit*.054*density)
      }
      for(let n=0;n<5;n++) {
        const u=(strand.offset+n*.213+t*strand.speed+progress*.18)%1*steps
        const k=Math.floor(u)*3, f=u%1
        const X=path[k]+f*(path[k+3]-path[k]), Y=path[k+1]+f*(path[k+4]-path[k+1])
        const power=max(.1,.55+.23*path[k+2])*(n===0?1:.44)*(1+burst)
        const r=(.5+light*1.4)*min(1.4,size/84+.3)
        if(n===0) {
          spot(X>0?violet:blue,X,Y,r*15,power*.85)
          spot(pearl,X,Y,r*4,power*.84)
          ctx.lineWidth=r*.74
          ctx.strokeStyle='#c9e8ff'
          ctx.globalAlpha=min(1,power*.85)
          ctx.beginPath()
          ctx.moveTo(X,Y)
          ctx.lineTo(path[k],path[k+1])
          ctx.stroke()
        }
        spot(ice,X,Y,r*2.7,power)
      }
    }
  }
  function resize() {
    w=canvas.clientWidth; h=canvas.clientHeight
    ratio=min(devicePixelRatio||1.25,1.8,sqrt(1500000/(w*h)))
    base.width=Math.round(w*ratio);base.height=Math.round(h*ratio)
    size=min(w/7.9,h/7.8)
    if(!live)return
    if(cached) {
      if(!overlay) {
        overlay=document.createElement('canvas')
        canvas.append(overlay)
      }
      overlay.width=base.width; overlay.height=base.height
      ctx=base.getContext('2d')
      trails.length=0
      paint()
      ctx=overlay.getContext('2d')
    }
    paint()
  }
  function running(){return live && visible && !paused && !document.hidden}
  function loop(now) {
    frame=0
    if(!running()) return
    frame=requestAnimationFrame(loop)
    if(last && now-last < 15) return
    if(!cached && last && samples<12) {
      slow+=now-last>39?1:0
      samples++
      if(slow>=4){
        cached=true
        canvas.classList.add('lightweight')
        resize()
      }
    }
    const dt=last ? min(.07,(now-last)/1000) : .016
    last=now
    x+=(px-x)*(1-exp(-5*dt));y+=(py-y)*(1-exp(-5*dt))
    t+=dt*(1+burst*3)
    burst*=exp(-dt*3)
    paint()
  }
  function sync() {
    cancelAnimationFrame(frame)
    last=0
    if(running())frame=requestAnimationFrame(loop)
  }
  hero.addEventListener('pointermove',e=>{
    if(!live||paused||e.pointerType!=='mouse')return
    const rect=canvas.getBoundingClientRect()
    px=max(-1,min(1,(e.clientX-rect.left)/w*2-1))
    py=max(-1,min(1,(e.clientY-rect.top)/h*2-1))
  })
  hero.addEventListener('pointerleave',()=>{px=py=0})
  canvas.addEventListener('pointerdown',()=>{if(!paused)burst=1})
  new ResizeObserver(resize).observe(canvas)
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(canvas)
  document.addEventListener('visibilitychange',sync)
  return {
    show(on){live=on;if(on)resize();sync()},
    pause(on){paused=on;sync()},
    boost(){if(!paused)burst=1},
    move(p){if(!paused)progress=p}
  }
}
