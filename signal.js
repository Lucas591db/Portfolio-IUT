// Ondes du portfolio. Les tracés sont décoratifs et ne capturent jamais les gestes.
;(() => {
  const {sin,cos,PI,exp,min,max,abs}=Math
  const tau=2*PI
  const clamp=(v,lo=0,hi=1)=>max(lo,min(hi,v))
  const $=(s,el=document)=>el.querySelector(s)
  const all=(s,el=document)=>Array.from(el.querySelectorAll(s))
  const body=document.body, html=document.documentElement
  const theme=[
    ['#48efff','#4581ff','#8654ff','#f2a0ff'],
    ['#667bff','#32c6ff','#44f6dc','#59adff'],
    ['#ff96e4','#965fff','#487bff','#a2ecff'],
    ['#7dfcd7','#46b5fe','#694aff','#faa1ed'],
    ['#b2a1ff','#746dff','#23d1fc','#91eeff']
  ]
  const hue=({administrer:0,connecter:1,programmer:2,securiser:4,surveiller:3,
    siem:1,lab:0,git:3,stage:4,travaux:2,404:4})[body.dataset.page]||0
  const fields=new Map()
  const active=new Set()
  const menu=$('#directory')
  let raf=0, last=0, elapsed=0, speed=0, lastY=scrollY, pointerX=-1, pointerY=-1
  let interval=1000/36, samples=0, costs=0
  const colors=(n)=>theme[(n+theme.length)%theme.length]

  // Une unique boucle pour les surfaces visibles. En pause, un seul dessin
  // au changement de taille, de thème, d'onglet ou de sélection.
  function request(){
    if(!raf && !document.hidden && active.size)raf=requestAnimationFrame(tick)
  }
  function tick(now){
    raf=0
    if(document.hidden||!active.size)return
    if(!playback.matches && last && now-last<interval-1.5)return request()
    const dt=last?min(.065,(now-last)/1000):.016
    last=now
    const moving=!playback.matches
    if(moving){
      speed*=exp(-dt*5.2)
      elapsed+=dt*(1+.58*abs(speed))
    }
    const start=performance.now()
    const visible=[...active].filter(f=>!menu.open||f.kind==='menu')
    for(const f of visible)f.bounds=f.canvas.getBoundingClientRect()
    for(const f of visible)f.draw(dt,moving)
    if(!moving||!visible.length)return
    costs+=performance.now()-start
    if(++samples===24){
      interval=costs/samples>12?1000/24:1000/36
      samples=costs=0
    }
    request()
  }
  const inView=new IntersectionObserver(entries=>{
    for(const e of entries){
      const f=fields.get(e.target)
      if(e.isIntersecting)active.add(f)
      else active.delete(f)
    }
    request()
  })
  const resize=new ResizeObserver(entries=>{
    for(const e of entries)fields.get(e.target).resize(e.contentRect)
    request()
  })
  class Field {
    constructor(host,kind,palette,seed){
      this.host=host
      this.kind=kind
      this.seed=seed
      this.phase=0
      this.target=0
      this.mx=.5
      this.my=.5
      this.energy=0
      this.front=-1
      this.start=.5
      this.tone=palette
      this.width=0
      this.canvas=document.createElement('canvas')
      this.canvas.className='current-field current-'+kind
      this.canvas.setAttribute('aria-hidden','true')
      this.ctx=this.canvas.getContext('2d')
      if(!this.ctx)return
      host.classList.add('with-current')
      host.append(this.canvas)
      fields.set(this.canvas,this)
      resize.observe(this.canvas)
      inView.observe(this.canvas)
    }
    resize(box){
      this.width=Math.round(box.width)
      this.height=Math.round(box.height)
      if(!this.width||!this.height)return
      const {width:w,height:h,canvas,ctx}=this
      this.ratio=min(devicePixelRatio||1,1.8,Math.sqrt(1000000/(w*h)))
      canvas.width=Math.round(w*this.ratio)
      canvas.height=Math.round(h*this.ratio)
      ctx.setTransform(this.ratio,0,0,this.ratio,0,0)
      ctx.lineCap='round'
      const cols=colors(this.tone)
      this.ink=ctx.createLinearGradient(0,0,w,h*.15)
      cols.forEach((v,i)=>this.ink.addColorStop(i/(cols.length-1),v))
      if(this.kind==='reader'){
        this.ink=ctx.createLinearGradient(0,0,0,h)
        cols.forEach((v,i)=>this.ink.addColorStop(i/(cols.length-1),v))
        return
      }
      this.N=clamp(Math.round(w/7),65,200)
      this.xy=new Float32Array((this.N+1)*2)
      this.bands=Math.round(clamp(w*.052,32,64))
      if(this.kind==='hero')this.bands=32
    }
    send(at=.5,step){
      this.start=clamp(at)
      this.front=0
      if(step!==undefined)this.target=step
      if(playback.matches)this.phase=this.target
      request()
    }
    // Dans la marge, chaque changement de rubrique envoie une onde
    // le long du fil de lecture, dans le sens du défilement.
    read(dt,moving){
      const {ctx,width:w,height:h}=this
      const t=moving?elapsed:0
      const head=this.front
      if(moving&&head>=0&&head<1.2)this.front+=dt*.85
      const y0=(this.start===0?head:1-head)*h
      const step=Math.ceil(h/135)
      ctx.clearRect(0,0,w,h)
      ctx.strokeStyle=this.ink
      for(let j=0;j<12;j++){
        ctx.beginPath()
        const offset=j*.21
        for(let y=0;y<=h;y+=step){
          const u=y/h, theta=13*u+offset+t*.64
          const ripple=head<0?0:exp(-(((y-y0)/(.09*h))**2))
          const band=.075+.076*cos(9*u-t*.75)+.32*ripple
          const x=w*(.5+band*sin(theta+1.6*cos(theta*.51)+ripple*3.1)+.037*cos(28*u+offset*2-t))
          ctx.lineTo(x,y)
        }
        ctx.lineWidth=j%5===0?1.2:.69
        ctx.globalAlpha=j%5===0?.73:.33
        ctx.stroke()
      }
      ctx.globalAlpha=1
    }
    draw(dt,moving){
      const {width:w,height:h,ctx,bounds:rect,kind,seed,N,xy,bands}=this
      if(!w||!h||!rect.width)return
      if(kind==='reader')return this.read(dt,moving)
      const x=(pointerX-rect.left)/rect.width
      const y=(pointerY-rect.top)/rect.height
      const nearby=moving && pointerX>=0 && x>=0 && x<=1 && y>-.4 && y<1.4
      const follow=1-exp(-dt*7)
      this.energy+=((nearby?1:0)-this.energy)*follow
      if(nearby){
        this.mx+=(x-this.mx)*follow
        this.my+=(clamp(y)-this.my)*follow
      }
      this.phase+=(this.target-this.phase)*(1-exp(-dt*4.5))
      const scroll=clamp((innerHeight*.5-rect.top-h*.5)/innerHeight,-1.2,1.2)
      const vel=moving?speed:0
      const phase=seed+elapsed*.59+this.phase*1.22+(moving?scroll*.86:0)
      const count=interval>40?Math.round(bands*.72):bands
      const amplitude=(kind==='hero'?.67:1)*(1+abs(vel)*.13)
      const spread=kind==='profile'?1+.16*sin(this.phase*2.7):1
      ctx.clearRect(0,0,w,h)
      ctx.globalCompositeOperation='lighter'
      ctx.strokeStyle=this.ink
      const dark=html.dataset.tone!=='day'
      const pulses=[]
      const focus=this.energy*(moving?1:0)
      const rippling=moving&&this.front>=0&&this.front<1.3
      if(rippling)this.front+=dt*1.12

      // Section elliptique autour d'une ligne de crête. Projection des fibres
      // en profondeur puis impulsion propagée dans les deux sens au toucher.
      const surface=[]
      for(let j=0;j<=N;j++){
        const u=j/N, angle=u*tau
        const local=focus*exp(-((u-this.mx)**2)*22)
        const pulse=abs(u-this.start)-this.front
        const displacement=rippling ? exp(-pulse*pulse*150)*cos(pulse*24)*(.15-.1*this.front) : 0
        const roll=angle*1.08+phase*.91+.54*sin(phase*.69-angle)
        const amplitudeY=.13+.067*cos(angle*1.32+phase*.68)
        const middle=.5+amplitude*(
          .165*sin(angle*1.04+phase*.69)+.08*cos(angle*1.77-phase*.62)+
          .04*sin(phase*1.29-angle*.45)+.29*local*(this.my-.5)+displacement
        )
        surface.push({
          u, middle, roll, amplitudeY:amplitude*spread*(amplitudeY+local*.048),
          twist:angle*.71-phase*.54+vel*.12,
          bow:sin(angle*.5), spark:abs(pulse)<.024&&rippling
        })
      }
      for(let i=0;i<count;i++){
        const q=i/(count-1), edge=abs(q-.5)*2
        const arc=(q-.5)*3.55
        const beam=i%13===0 || i===count-1
        const glint=(q*7.37+elapsed*(.073+.025*sin(i*8))+this.phase*.085)%1
        const head=Math.round(glint*N)
        const ahead=kind==='hero'?.04:.085
        ctx.beginPath()
        for(let j=0;j<=N;j++){
          const s=surface[j]
          const v=s.roll+arc
          const depth=cos(v)
          const perspective=1/(1-.093*depth)
          const k=j*2
          const X=w*(s.u+(depth*.025+ahead*(q-.5)*sin(s.twist))*s.bow)
          const Y=h*(s.middle+perspective*s.amplitudeY*(sin(v)+.55*edge*cos(s.twist+q*4.1)))
          xy[k]=X
          xy[k+1]=Y
          if(j===0)ctx.moveTo(X,Y)
          else ctx.lineTo(X,Y)
          if((j===head&&i%2===0)||(s.spark&&i%7===0))pulses.push(X,Y,depth)
        }
        ctx.lineWidth=beam?1.32:.68
        ctx.globalAlpha=(beam?.76:.27+.13*sin(i*17.84))*(.74+.26*edge)
        ctx.stroke()
        if(beam){
          ctx.globalAlpha=.065
          ctx.lineWidth=6
          ctx.stroke()
          ctx.globalAlpha=.025
          ctx.lineWidth=16
          ctx.stroke()
        }
        if(i%3===0){
          ctx.beginPath()
          const width=Math.ceil(N*.06)
          const first=max(0,head-width)
          for(let j=first;j<=head;j++){
            if(j===first)ctx.moveTo(xy[2*j],xy[2*j+1])
            else ctx.lineTo(xy[2*j],xy[2*j+1])
          }
          ctx.lineWidth=1.38
          ctx.globalAlpha=.82
          ctx.stroke()
        }
      }
      ctx.fillStyle=this.ink
      for(let j=0;j<pulses.length;j+=3){
        const X=pulses[j],Y=pulses[j+1],radius=1.05+pulses[j+2]*.49
        ctx.globalAlpha=.12
        ctx.beginPath()
        ctx.arc(X,Y,radius*4,0,tau)
        ctx.fill()
        ctx.globalAlpha=.95
        ctx.fillStyle=dark?'#effaff':'#ffffff'
        ctx.beginPath()
        ctx.arc(X,Y,radius,0,tau)
        ctx.fill()
        ctx.fillStyle=this.ink
      }
      ctx.globalAlpha=1
      ctx.globalCompositeOperation='source-over'
    }
  }

  function field(selector,kind,color,seed){
    const host=$(selector)
    if(host)return new Field(host,kind,color,seed)
  }
  const cover=field('.hero','hero',0,1.3)
  const intro=field('.intro,.missing','intro',hue,hue*1.28+.35)
  const index=field('.index-top','index',2,2.1)
  const stage=field('#stage','stage',4,.6)
  const work=field('#projets .pin','projects',3,2.6)
  const categories=field('#categories','skills',1,4.1)
  const profile=field('#profil .chronology','profile',0,.85)
  const footer=field('footer','footer',hue,1.8)
  const links=field('#directory','menu',hue,4.15)
  function current(signal,n,x){
    if(signal)signal.send(x,n)
  }
  function follow(selector,key,callback){
    const el=$(selector)
    if(el)new MutationObserver(()=>callback(el)).observe(el,{attributes:true,attributeFilter:[key]})
  }
  follow('.hero','data-scene',el=>current(cover,['fibre','globe','device','plan'].indexOf(el.dataset.scene),.8))
  follow('.chronology','data-state',el=>current(profile,+el.dataset.state,.12+.38*el.dataset.state))
  follow('.intro [data-state]','data-state',el=>current(intro,+el.dataset.state,.74))
  follow('#directory','open',el=>{if(el.open)current(links,0,.5);request()})
  follow('html','data-tone',request)
  for(const [selector,signal] of [['#categories .plates',categories],['#stage .plates',stage],['#projets .film',work],['.showcase .stageboard',index]]){
    const group=$(selector)
    if(!group)continue
    let previous=-1
    new MutationObserver(()=>{
      const i=Array.from(group.children).findIndex(el=>el.matches('.on,.is-current'))
      if(i<0||i===previous)return
      previous=i
      current(signal,i%5,i%2?.2:.8)
    }).observe(group,{attributes:true,subtree:true,attributeFilter:['class']})
  }
  all('.directory-links a').forEach((a,i)=>{
    const pulse=()=>current(links,i*.42,i%2?.76:.24)
    a.addEventListener('pointerenter',pulse)
    a.addEventListener('focus',pulse)
  })
  let moveFrame=0
  function move(e){
    pointerX=e.clientX
    pointerY=e.clientY
    // Le halo suit les coordonnées de la rangée survolée, sans curseur secondaire.
    const row=e.target.closest('.row,.list a,.directory-links a,.next,.project-art,.console,.btn')
    if(!row||moveFrame||playback.matches)return
    moveFrame=requestAnimationFrame(()=>{
      moveFrame=0
      const r=row.getBoundingClientRect()
      row.style.setProperty('--beam-x',(pointerX-r.left)+'px')
      row.style.setProperty('--beam-y',(pointerY-r.top)+'px')
    })
  }
  document.addEventListener('pointermove',move,{passive:true})
  document.addEventListener('pointerdown',e=>{
    move(e)
    if(playback.matches)return
    for(const f of active){
      if(f.host.contains(e.target)){
        const rect=f.canvas.getBoundingClientRect()
        f.send((e.clientX-rect.left)/max(1,rect.width))
      }
    }
  },{passive:true})
  document.documentElement.addEventListener('pointerleave',()=>{pointerX=pointerY=-1})
  window.addEventListener('scroll',()=>{
    speed=clamp(speed+(scrollY-lastY)*.007,-1.7,1.7)
    lastY=scrollY
  },{passive:true})
  document.addEventListener('visibilitychange',request)
  window.addEventListener('pageshow',request)
  playback.addEventListener('change',()=>{
    last=0
    if(playback.matches){
      for(const field of fields.values())field.front=-1
      for(const a of document.getAnimations())if(a.id==='light-pass'||a.id==='local')a.cancel()
    }
    request()
  })

  // Un fragment de lumière se propage sur les titres, depuis le repère actif.
  // Pas de découpe des mots : les titres gardent leur sélection et leur structure.
  function play(el,steps,duration,delay=0){
    if(!el||playback.matches||!el.animate)return
    return el.animate(steps,{id:'light-pass',duration,delay,easing:'cubic-bezier(.22,.75,.22,1)',fill:'backwards'})
  }
  function reveal(el){
    if(playback.matches)return
    if(el.matches('h1,h2,h3')){
      play(el,[{clipPath:'polygon(-4% -10%, -2% -10%, -8% 115%, -10% 115%)',translate:'0 .24em'},
               {clipPath:'polygon(-4% -10%, 122% -10%, 108% 115%, -4% 115%)',translate:'0 0'}],760)
      flash(el)
    }else if(el.matches('.documents figure,.console,.stage-img,.stageboard,.plates,.project-art')){
      sweep(el)
    }else{
      play(el,[{opacity:.52,translate:'0 12px'},{opacity:1,translate:'0 0'}],445)
    }
  }
  function flash(el){
    if(!el||playback.matches||!CSS.supports('background-clip','text'))return
    el.classList.add('light-type')
    const animation=play(el,[{backgroundPosition:'110% 50%'},{backgroundPosition:'-10% 50%'}],1250)
    if(animation)animation.onfinish=animation.oncancel=()=>el.classList.remove('light-type')
    else el.classList.remove('light-type')
  }
  function sweep(el){
    if(playback.matches||!el.animate)return
    let ray=$(':scope > .light-scan',el)
    if(!ray){
      ray=document.createElement('span')
      ray.setAttribute('aria-hidden','true')
      ray.className='light-scan'
      el.append(ray)
    }
    ray.getAnimations().forEach(a=>a.cancel())
    const pass=play(ray,[{transform:'translateX(-104%)',opacity:0},{opacity:1,offset:.29},
      {opacity:.85,offset:.62},{transform:'translateX(104%)',opacity:0}],1040)
    if(pass)pass.onfinish=pass.oncancel=()=>{
      if(!ray.getAnimations().length)ray.remove()
    }
  }
  const entrances=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(!entry.isIntersecting)continue
      entrances.unobserve(entry.target)
      reveal(entry.target)
    }
  },{rootMargin:'0px 0px -3% 0px'})
  all('.intro h1,.missing h1,.index-top h1,.prose h2,.documents h2,.compose h3,footer h2,.row,.documents figure,.console,.stage-img,.stageboard,.plates,.project-art,.next').forEach(el=>entrances.observe(el))
  for(const trigger of all('.choices button,.row-switch button,.transport button,.tabs a')){
    trigger.addEventListener('click',()=>{
      const zone=trigger.closest('.console,.preview,#projets,.index-top')
      if(!zone)return
      const art=zone.matches('.console')?zone:$('.plates,.is-current .project-art',zone)
      if(art)sweep(art)
      else flash($('h1',zone))
    })
  }
  for(const el of all('#profil h2,#stage h2,.hero h1,.frame h3,footer h2')){
    el.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&!el.classList.contains('light-type'))flash(el)})
  }
  // Onde d'arrivée dans les illustrations, y compris au clavier et au balayage tactile.
  for(const el of all('.stageboard,.plates,.film')){
    let chosen
    new MutationObserver(()=>{
      const next=$(':scope > .on,:scope > .is-current',el)
      if(!next||next===chosen)return
      chosen=next
      const box=$('.project-art',next)||el
      if(box.getBoundingClientRect().top>innerHeight)return
      sweep(box)
      const title=$('h3',next)
      if(title)flash(title)
    }).observe(el,{attributes:true,subtree:true,attributeFilter:['class']})
  }
  // Reprendre le signal dans la marge à mesure que le lecteur avance.
  const prose=$('.prose')
  if(prose){
    const gutter=document.createElement('div')
    gutter.className='reading-wave'
    gutter.setAttribute('aria-hidden','true')
    prose.append(gutter)
    const reader=new Field(gutter,'reader',hue,0)
    const track=$('.track-title')
    if(track)new MutationObserver(()=>{
      if(!playback.matches)reader.send(speed<0?1:0)
    }).observe(track,{childList:true})
  }
  const markers=all('aside details a')
  if(markers.length){
    const pin=document.createElement('span')
    pin.className='reading-light'
    pin.setAttribute('aria-hidden','true')
    const aside=$('aside')
    aside.append(pin)
    function place(){
      const link=$('a.active',aside)
      const visible=!!link?.offsetHeight
      pin.hidden=!visible
      if(!visible)return
      const box=link.getBoundingClientRect(), left=aside.getBoundingClientRect()
      pin.style.transform='translate3d('+(box.left-left.left+1)+'px,'+(box.top-left.top+aside.scrollTop+box.height/2)+'px,0)'
    }
    const change=new MutationObserver(place)
    markers.forEach(link=>change.observe(link,{attributes:true,attributeFilter:['class']}))
    new ResizeObserver(place).observe(aside)
  }
})()
