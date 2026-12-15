// Illustration originale de liaisons fictives. Les contours Natural Earth
// sont des intervalles de longitude, produits hors ligne par _src/land.py.
window.createGlobe = function createGlobe(hero) {
  const box = hero.querySelector('.sky')
  const canvas = box.querySelector('canvas')
  const turn = box.querySelector('.rotate')
  const home = box.querySelector('.locate')
  const toggle = hero.querySelector('.freeze')
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const bands = JSON.parse(box.querySelector('#coasts').textContent)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const mobile = matchMedia('(max-width:700px)')
  const {sin,cos,sqrt,PI,abs,min,max} = Math
  const tau = 2*PI, rad = PI/180
  const clamp = (x,lo=0,hi=1) => max(lo,min(hi,x))
  let seed = 1937
  function random() {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  let w,h,r,cx,cy,ratio,labelX,labelY,arrival=null
  let frame=0, last=0, elapsed=0, intro=0, visible=false, enabled=false
  let paused=reduced.matches, yaw=-.16, pitch=.37, bank=-.21, spin=0
  let px=0,py=0,dx=0,dy=0, surge=0, dragging=null, hover=false

  function surface(lon,lat) {
    return [sin(lon)*cos(lat),sin(lat),cos(lon)*cos(lat)]
  }
  // Rangées denses près de l'équateur, points équidistants aux hautes latitudes.
  const positions = new Float32Array(bands.length*bands.length*4)
  let count=0
  bands.forEach((band,j) => {
    if (!band.length) return
    const lat = PI/2-(j+.5)*PI/bands.length
    const n = Math.round(2*bands.length*cos(lat))
    let edge = 0
    for (let i=0;i<n;i++) {
      const lon = -PI+(i+.5*(j%2))*tau/n
      while (edge<band.length && lon*1800/PI >= band[edge]) edge++
      if (edge%2) {
        positions[count++]=sin(lon)*cos(lat)
        positions[count++]=sin(lat)
        positions[count++]=cos(lon)*cos(lat)
        positions[count++]=random()
      }
    }
  })
  const dots = positions.subarray(0,count)
  const hubs = [
    [2.64,50.53],[-73.93,40.71],[-43.17,-22.9],[31.23,30.04],[139.7,35.67],
    [103.82,1.35],[151.2,-33.87],[-122.42,37.77],[18.42,-33.92],[55.27,25.2],
    [-99.13,19.43],[-21.9,64.14],[77.2,28.61],[37.62,55.75],[3.38,6.52],
    [116.41,39.9],[-58.38,-34.6],[-70.65,-33.45],[-123.11,49.28],[174.76,-36.84],
    [-17.44,14.7],[121.47,31.23],[28.98,41.01],[126.98,37.56],[-157.86,21.31]
  ].map(([lon,lat]) => surface(lon*rad,lat*rad))
  const routes = [
    [0,1],[0,9],[0,14],[1,2],[0,11],[3,12],[3,8],[9,5],[14,2],[14,8],
    [8,5],[12,21],[15,4],[5,4],[5,6],[4,18],[19,6],[7,10],[18,1],[7,1],
    [10,17],[2,16],[13,0],[12,13],[16,8],[0,20],[20,10],[11,18],[21,6],
    [0,22],[22,3],[15,13],[23,4],[7,24],[24,4],[24,19],[15,5],[10,1],[17,19]
  ].map(([a,b],i) => {
    const A = hubs[a], B = hubs[b]
    const len = Math.acos(clamp(A[0]*B[0]+A[1]*B[1]+A[2]*B[2],-1,1))
    const rise = .045+len*(.09+random()*.15)
    const points = []
    // Slerp sur le grand cercle, avec une altitude nulle aux deux extrémités.
    for (let k=0;k<=44;k++) {
      const u=k/44, z=(1+4*rise*u*(1-u))/sin(len)
      const l=z*sin((1-u)*len), m=z*sin(u*len)
      points.push([A[0]*l+B[0]*m,A[1]*l+B[1]*m,A[2]*l+B[2]*m])
    }
    return {points,phase:random(),speed:.18+random()*.23,hot:a===0 || i%4===0}
  })
  const grid = []
  for (let j=0;j<12;j++) {
    grid.push(Array.from({length:57},(_,i) => surface(j*PI/6,(i/56-.5)*PI)))
  }
  for (let j=-4;j<=4;j++) {
    grid.push(Array.from({length:93},(_,i) => surface(i/92*tau,j*PI/12)))
  }
  const stars = Array.from({length:620},() => [random(),random(),random(),random()])
  const flakes = Array.from({length:165},() => [random()*tau,1.11+random()*.49,random(),random()])
  function glow(rgb) {
    const sun=document.createElement('canvas')
    sun.width=sun.height=128
    const c=sun.getContext('2d')
    const g=c.createRadialGradient(64,64,0,64,64,64)
    for (const [stop,alpha] of [[0,1],[.05,.94],[.13,.53],[.31,.2],[.62,.054],[1,0]]) {
      g.addColorStop(stop,'rgba('+rgb+','+alpha+')')
    }
    c.fillStyle=g
    c.fillRect(0,0,128,128)
    return sun
  }
  const azure=glow('49,115,255'), white=glow('181,226,255')
  function flare(x,y,size,opacity=1,texture=azure) {
    ctx.globalAlpha=clamp(opacity)
    ctx.drawImage(texture,x-size,y-size,size*2,size*2)
    ctx.globalAlpha=1
  }
  function dot(x,y,size,color) {
    ctx.fillStyle=color
    ctx.beginPath()
    ctx.arc(x,y,size,0,tau)
    ctx.fill()
  }

  // Caméra en perspective, exprimée en rayons terrestres.
  const distance=6, horizon=1/distance, lens=sqrt(distance*distance-1)
  let a,b,c,d,e,f,g,j,k
  function camera() {
    const Y=cos(yaw), S=sin(yaw), P=cos(pitch), T=sin(pitch), R=cos(bank), B=sin(bank)
    a=R*Y+B*T*S; b=-B*P; c=-R*S+B*T*Y
    d=B*Y-R*T*S; e=R*P; f=-B*S-R*T*Y
    g=P*S; j=T; k=P*Y
  }
  function project(v,out) {
    const x=v[0],y=v[1],z=v[2]
    const depth=g*x+j*y+k*z
    const scale=lens/(distance-depth)
    const X=(a*x+b*y+c*z)*scale, Y=-(d*x+e*y+f*z)*scale
    out[0]=r*X; out[1]=r*Y; out[2]=depth
    return depth>horizon || X*X+Y*Y>1.0001
  }
  const p = [0,0,0]
  function path(points, color, width, surfaceOnly=false) {
    let pen=false, seen=false
    ctx.beginPath()
    for (const v of points) {
      if (!project(v,p) || (surfaceOnly && p[2]<horizon)) { pen=false; continue }
      if (pen) ctx.lineTo(p[0],p[1])
      else ctx.moveTo(p[0],p[1])
      pen=seen=true
    }
    if (!seen) return
    ctx.strokeStyle=color
    ctx.lineWidth=width
    ctx.stroke()
  }

  // Les dégradés fixes et les lueurs du limbe sont mis en cache au redimensionnement.
  let globe
  function sphere() {
    globe=document.createElement('canvas')
    const extent=Math.ceil(r*1.6*ratio)
    globe.width=globe.height=extent*2
    const light=globe.getContext('2d')
    light.translate(extent,extent)
    light.scale(r*ratio,r*ratio)
    function coat(x,y,s,stops) {
      const grad=light.createRadialGradient(x,y,0,x,y,s)
      for (const [pos,color] of stops) grad.addColorStop(pos,color)
      light.fillStyle=grad
      light.fillRect(-1.6,-1.6,3.2,3.2)
    }
    coat(0,0,1.56,[[0,'#00000000'],[.60,'#31a2ff42'],[.65,'#1674ef34'],[.69,'#1c73d919'],[1,'#0460e500']])
    coat(.62,-.69,.67,[[0,'#45bbffbb'],[.25,'#2499fe33'],[1,'#0070da00']])
    light.beginPath()
    light.arc(0,0,1,0,tau)
    light.clip()
    coat(.4,-.54,1.64,[[0,'#182240'],[.36,'#12161e'],[.72,'#070d16'],[1,'#06080e']])
    coat(-.65,.78,1.32,[[0,'#213044'],[.49,'#11233633'],[1,'#18223000']])
    coat(.78,-.66,1.28,[[0,'#3dc5ffce'],[.22,'#3188cd3a'],[.5,'#1e84fc15'],[1,'#1d7cfc00']])
    coat(0,0,1,[[0,'#00000000'],[.79,'#00000000'],[.93,'#2b7cc410'],[.985,'#5ad8fe39'],[1,'#96ffffa6']])
    const rim=light.createLinearGradient(-.7,.7,.7,-.7)
    rim.addColorStop(0,'#758ca4')
    rim.addColorStop(.42,'#2f8ded66')
    rim.addColorStop(.8,'#49cbff')
    rim.addColorStop(1,'#c1ffff')
    light.strokeStyle=rim
    light.lineWidth=1.5/r
    light.stroke()
  }
  function space(t) {
    ctx.globalCompositeOperation='source-over'
    ctx.clearRect(-cx,-cy,w,h)
    for (const star of stars) {
      if (star[0]<.39 || (w<700 && star[3]<.56)) continue
      const x=star[0]*w-cx+star[2]*dx*12, y=star[1]*h-cy+star[2]*dy*8
      if (x*x+y*y<r*r) continue
      const amount=clamp(x/r+1.91)*clamp((1-abs(y/(h*.5)))*6)
      const sz=star[2]*star[2]*1.45+.35
      ctx.globalAlpha=amount*(.31+.21*sin(t*1.5+star[3]*tau))
      ctx.fillStyle=star[3]<.4?'#4ba9ef':'#b9ffde'
      ctx.fillRect(x,y,sz,sz)
    }
    ctx.globalAlpha=1
    const width=globe.width/ratio
    ctx.drawImage(globe,-width*.5,-width*.5,width,width)
  }

  const colours=['#354849','#405f6a','#3e6d88','#3f83ad','#44a1d9','#4dbbfb','#59d3ff','#70ecff','#83ffff','#9dffff','#b9ffff','#d4ffff']
  const rows=colours.map(() => [])
  function world() {
    for (const line of grid) path(line,'#89dedb52',max(.42,r*.002),true)
    for (const row of rows) row.length=0
    // Regrouper les points par teinte pour limiter les appels au canevas.
    const stride=r<175 ? 8 : 4
    for (let i=0;i<dots.length;i+=stride) {
      const x=dots[i],y=dots[i+1],z=dots[i+2]
      const Z=g*x+j*y+k*z
      if (Z<horizon) continue
      const scale=lens/(distance-Z)
      const X=(a*x+b*y+c*z)*scale, Y=-(d*x+e*y+f*z)*scale
      const light=.48+.31*X-.42*Y+.15*Z
      const grain=dots[i+3]
      const tone=Math.floor(clamp(light+grain*.38-.18,0,.999)*colours.length)
      const radius=r*(stride===8?.0052:.0043)*(.64+.62*grain)*(.63+.44*Z)
      rows[tone].push(X*r,Y*r,max(.43,radius))
    }
    for (let n=0;n<rows.length;n++) {
      const row=rows[n]
      ctx.fillStyle=colours[n]
      ctx.beginPath()
      for (let i=0;i<row.length;i+=3) {
        const x=row[i],y=row[i+1],size=row[i+2]
        ctx.moveTo(x+size,y)
        ctx.arc(x,y,size,0,tau)
      }
      ctx.fill()
    }
  }

  function network(t) {
    const unit=clamp(r/250,.64,1.32)
    ctx.globalCompositeOperation='lighter'
    for (const line of routes) {
      const {points,hot}=line
      path(points,hot?'#208effb0':'#3fbbff59',unit*(hot?1.12:.85))
      const q=((line.phase+t*line.speed)%1)*1.3
      if (q>1.17) continue
      for (let m=7;m>=0;m--) {
        const n=(q-m*.013)*44
        if (n<0 || n>=44) continue
        const u=Math.floor(n), z=n-u
        const v=points[u], next=points[u+1]
        const pos=[v[0]+(next[0]-v[0])*z,v[1]+(next[1]-v[1])*z,v[2]+(next[2]-v[2])*z]
        if (!project(pos,p)) continue
        if (m===0) flare(p[0],p[1],unit*(hot?15:9),.95)
        ctx.globalAlpha=(1-m/8)*(hot?.96:.77)
        dot(p[0],p[1],unit*(1.9-m*.16),m?'#2ba2fe':'#b2ffff')
        ctx.globalAlpha=1
      }
    }
    for (let i=0;i<hubs.length;i++) {
      if (!project(hubs[i],p) || p[2]<horizon) continue
      const x=p[0],y=p[1],focal=i===0
      const cycle=(t*.53+i*.323)%1
      const glow=unit*(1+.2*sin(t*3+i*8))*(focal?1.75:1)
      if (focal || i%3===0) {
        ctx.globalAlpha=.81*(1-cycle)
        ctx.beginPath()
        ctx.arc(x,y,unit*(5+cycle*(focal?21:12)),0,tau)
        ctx.strokeStyle='#63e5ff'
        ctx.lineWidth=1.1
        ctx.stroke()
        ctx.globalAlpha=1
      }
      flare(x,y,glow*21,.89)
      flare(x,y,glow*7,.85,white)
      dot(x,y,unit*(focal?3.6:2.1),'#cbffff')
    }
    ctx.globalCompositeOperation='source-over'
  }

  // Orbites inclinées. La moitié arrière de chaque ellipse passe derrière la Terre.
  function rings(t,front) {
    ctx.save()
    ctx.globalCompositeOperation='lighter'
    if (!front) {
      ctx.beginPath()
      ctx.rect(-cx,-cy,w,h)
      ctx.arc(0,0,r+.12,0,tau)
      ctx.clip('evenodd')
    }
    const start=front?0:PI
    const unit=clamp(r/256,.65,1.3)
    const lean=-.385+.047*sin(t*.4)+dy*.085
    for (let n=0;n<12;n++) {
      const primary=n<8
      const angle=primary ? lean+.014*(n-3) : (n===8?.83:n===9?-1.03:n===10?-.14:.134)
      const width=r*(primary?1.46+(n-3)*.035:1.13+(n-8)*.081)
      const depth=r*(primary?.28+.042*sin(n*.61+t*.38)+.042*dy:n===8?.54:n===9?.72:.43)
      const rate=primary ? .64+n*.066 : .32+n*.04
      const tip=(t*rate+n*2.35+.32)%tau
      const bright=n===3 || n===6
      const main=n===3
      ctx.save()
      ctx.rotate(angle)
      const arc=(from,to,line,stroke) => {
        ctx.beginPath()
        ctx.ellipse(0,0,width,depth,0,from,to)
        ctx.lineWidth=line
        ctx.strokeStyle=stroke
        ctx.stroke()
      }
      arc(start,start+PI,unit*(main?1.2:.69),bright?'#31a3ffb0':primary?'#2da7ff54':'#8fffff38')
      if (main) {
        arc(start,start+PI,unit*8,'#087cfb0c')
        arc(start,start+PI,unit*3,'#0892ff21')
      }
      for (let m=0;m<14;m++) {
        const segment=(primary?.056:.032)
        const head=tip-m*segment+(tip-m*segment<0?tau:0)
        if ((head<PI)!==front) continue
        ctx.globalAlpha=(1-m/14)**2
        arc(head-segment,head+.002,(bright?1.78:1)*unit,bright?'#8bffff':'#48beff')
      }
      ctx.globalAlpha=1
      if ((tip<PI)===front) {
        const x=width*cos(tip),y=depth*sin(tip)
        flare(x,y,unit*(main?44:bright?26:14),main?1:.76)
        if (bright) flare(x,y,unit*9,.96,white)
        dot(x,y,(bright?2.36:1.36)*unit,'#b2ffff')
      }
      ctx.restore()
    }
    ctx.rotate(lean)
    for (const z of flakes) {
      const m=(z[0]+t*(.09+.23*z[2]))%tau
      if ((m<PI)!==front) continue
      const x=r*z[1]*cos(m), y=r*(.19+.23*z[3])*sin(m)
      ctx.globalAlpha=.16+.64*z[3]
      ctx.fillStyle=z[3]<.77?'#218eee':'#8dffff'
      const size=(.44+1.49*z[2])*unit
      ctx.fillRect(x,y,size,size)
    }
    ctx.restore()
  }


  // Le trait est ancré dans la projection du point géographique de Béthune.
  function pin() {
    if (!project(hubs[0],p) || p[2]<=horizon) return
    const x=p[0], y=p[1], fade=clamp((p[2]-horizon)*3.1)
    if (x<labelX+8) return
    const bend=min(max(x-labelX-14,0),max(0,y-labelY))
    ctx.save()
    ctx.globalAlpha=fade
    ctx.beginPath()
    ctx.moveTo(labelX,labelY)
    ctx.lineTo(x-bend,labelY)
    ctx.lineTo(x,labelY+bend)
    ctx.lineTo(x,y)
    ctx.lineWidth=.85
    ctx.strokeStyle='#84f2ff9e'
    ctx.stroke()
    ctx.fillStyle='#5bc9ff'
    ctx.fillRect(labelX-1.6,labelY-1.6,3.2,3.2)
    ctx.strokeStyle='#a1ffff'
    ctx.lineWidth=1.1
    ctx.beginPath()
    ctx.arc(x,y,r*.024+3,0,tau)
    ctx.stroke()
    ctx.restore()
  }

  function locate() {
    intro=spin=0
    const delta=Math.atan2(sin(.18-yaw),cos(.18-yaw))
    if (paused || reduced.matches) {
      yaw+=delta
      pitch=.48
      bank=-.21
      paint()
      status()
    } else {
      arrival={yaw,delta,pitch,bank,time:0}
    }
  }
  home.onclick=locate

  function paint() {
    if (!w || !r || !enabled) return
    const t=elapsed
    ctx.setTransform(ratio,0,0,ratio,cx*ratio,cy*ratio)
    camera()
    space(t)
    rings(t,false)
    world()
    network(t)
    rings(t,true)
    pin()
    ctx.globalCompositeOperation='lighter'
    const edge=-.76+.15*sin(t*.65)+dx*.06
    const X=r*cos(edge),Y=r*sin(edge)
    flare(X,Y,r*.54,.64)
    flare(X,Y,r*.16,.82,white)
    flare(X,Y,r*.086,.9)
    if (surge>.01) {
      ctx.beginPath()
      ctx.arc(0,0,r*(1+(1-surge)*.58),0,tau)
      ctx.strokeStyle='rgba(127,187,255,'+surge*.66+')'
      ctx.lineWidth=.9
      ctx.stroke()
    }
    ctx.globalCompositeOperation='source-over'
  }

  function resize() {
    if (!enabled) return
    w=canvas.clientWidth; h=canvas.clientHeight
    if (!w || !h) return
    const small=mobile.matches
    ratio=min(devicePixelRatio||1, small ? 2 : 1.65, sqrt(2000000/(w*h)))
    canvas.width=Math.round(w*ratio)
    canvas.height=Math.round(h*ratio)
    cx=small ? w*.5 : w*(.5+.245/1.18)
    cy=small ? h*.51 : h*.466
    r=small ? min(h*.321,w*.301) : min(h*.372,w*.184)
    labelX=home.offsetLeft+home.offsetWidth+6-canvas.offsetLeft-cx
    labelY=home.offsetTop+home.offsetHeight/2-canvas.offsetTop-cy
    sphere()
    paint()
  }
  function status() {
    const degrees=Math.floor((yaw/rad%360+360)%360)
    if (Number(turn.getAttribute('aria-valuenow'))!==degrees) turn.setAttribute('aria-valuenow',degrees)
  }
  function canRun() {
    return visible && enabled && !document.hidden && !paused
  }
  let interval=1000/60, samples=0, work=0
  function loop(now) {
    frame=0
    if (!canRun()) return
    frame=requestAnimationFrame(loop)
    if (last && now-last<interval-1.6) return
    const dt=last ? clamp((now-last)/1000,0,.066) : 1/60
    last=now
    const start=performance.now()
    const smooth=1-Math.exp(-dt*5.7)
    dx+=(px-dx)*smooth
    dy+=(py-dy)*smooth
    if (arrival) {
      arrival.time=min(1,arrival.time+dt/.95)
      const u=arrival.time*arrival.time*(3-2*arrival.time)
      yaw=arrival.yaw+arrival.delta*u
      pitch=arrival.pitch+(.48-arrival.pitch)*u
      bank=arrival.bank+(-.21-arrival.bank)*u
      if (u===1) { arrival=null; surge=1 }
    } else if (!dragging) {
      const advance=min(intro,dt)
      if (intro>0) {
        yaw+=1.36*((intro/.94)**3-((intro-advance)/.94)**3)
        intro-=advance
      }
      yaw+=dt*((hover?.054:.124)+spin)
      pitch+=((.37+dy*.18+.074*sin(elapsed*.39))-pitch)*smooth*.55
      bank+=(-.22+dx*.13+.04*sin(elapsed*.31)-bank)*smooth
      spin*=Math.exp(-dt*2.65)
    }
    elapsed+=dt*(1+1.95*surge)
    surge*=Math.exp(-dt*2.4)
    paint()
    status()
    work+=performance.now()-start
    if (++samples>=36) {
      interval=work/samples>22 ? 1000/30 : 1000/60
      samples=work=0
    }
  }
  function sync() {
    if (frame) cancelAnimationFrame(frame)
    frame=0
    last=0
    if (canRun()) frame=requestAnimationFrame(loop)
  }
  function pause(value) {
    paused=value
    toggle.classList.toggle('paused',paused)
    const label=paused?'Lancer l’animation':'Mettre l’animation en pause'
    toggle.setAttribute('aria-label',label)
    toggle.title=label
    if (paused) {intro=spin=surge=0; arrival=null}
    sync()
  }
  function boost() {
    if (!paused && enabled && !dragging) {
      surge=1
      spin=1.27
      arrival=null
    }
  }

  turn.addEventListener('pointerdown',event => {
    if (!event.isPrimary || event.button!==0) return
    turn.setPointerCapture(event.pointerId)
    intro=spin=0
    arrival=null
    dragging={id:event.pointerId,x:event.clientX,y:event.clientY,time:event.timeStamp,dist:0}
  })
  turn.addEventListener('pointermove',event => {
    if (!event.isPrimary) return
    if (!dragging) {
      const area=turn.getBoundingClientRect()
      px=clamp(2*(event.clientX-area.left)/area.width-1,-1,1)
      py=clamp(2*(event.clientY-area.top)/area.height-1,-1,1)
      hover=true
      return
    }
    const sx=dragging.x-event.clientX, sy=event.clientY-dragging.y
    const dt=max(12,event.timeStamp-dragging.time)
    yaw+=sx/r
    pitch=clamp(pitch+sy/r,-1.2,1.2)
    spin=clamp(1000*sx/(dt*r),-3.85,3.85)
    dragging.x=event.clientX
    dragging.y=event.clientY
    dragging.time=event.timeStamp
    dragging.dist+=abs(sx)+abs(sy)
    if (paused) {paint();status()}
  })
  function end(event) {
    if (!dragging || dragging.id!==event.pointerId) return
    const tap=event.type==='pointerup' && dragging.dist<6
    if (paused || event.type!=='pointerup' || event.timeStamp-dragging.time>100) spin=0
    dragging=null
    if (tap) boost()
  }
  for (const type of ['pointerup','pointercancel','lostpointercapture']) turn.addEventListener(type,end)
  turn.addEventListener('pointerleave',()=>{hover=false; px=py=0})
  turn.addEventListener('keydown',event => {
    const sign={ArrowLeft:-1,ArrowRight:1,ArrowDown:-1,ArrowUp:1}[event.key]
    if (sign || event.key==='Home' || event.key==='End') {
      event.preventDefault()
      pause(true)
      yaw=sign ? yaw+sign*rad*10 : event.key==='Home' ? 0 : 359*rad
      paint()
      status()
    } else if (event.key===' ' || event.key==='Enter') {
      event.preventDefault()
      pause(!paused)
    }
  })
  toggle.onclick=()=>pause(!paused)
  reduced.addEventListener('change',()=>pause(reduced.matches))
  document.addEventListener('visibilitychange',sync)
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting
    sync()
  }).observe(box)
  new ResizeObserver(resize).observe(canvas)
  pause(paused)
  let first=true
  return {
    boost, locate, pause,
    show(on) {
      enabled=on
      box.hidden=false
      if (on) {
        if (first && !paused) {
          intro=.94
          yaw-=1.36
        }
        first=false
        resize()
        status()
      } else {
        dragging=arrival=null
        intro=spin=surge=0
      }
      sync()
    }
  }
}
