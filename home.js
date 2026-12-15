// Interactions propres à l’accueil. Les liens et le contenu restent dans le HTML.
;(() => {
  const find = (selector, scope = document) => scope.querySelector(selector)
  const list = (selector, scope = document) => [...scope.querySelectorAll(selector)]
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  const curve = 'cubic-bezier(.2,.8,.24,1)'
  function play(el, frames, duration, delay = 0, easing = curve) {
    if (still.matches || !el.animate) return
    return el.animate(frames, { duration, delay, easing, fill:'backwards', id:'accueil' })
  }

  const hero = find('.hero')
  const board = find('.tilt')
  const plan = find('.blueprint')
  const beam = find('.beam')
  const toggle = find('.mode')
  const photo = find('img', board)
  const signal = find('.signal')
  const full = 'inset(0% 0% 0% 0%)'
  const closed = 'inset(0% 0% 0% 100%)'
  let pinned = false, probing = false, sweep, follow = 0, pointer = 0, idle
  hero.classList.add('live')
  const sky = find('.sky')
  const views = find('.views')
  const optics = find('.optics',views)
  const freeze = find('.freeze',views)
  let fibre
  try { fibre=window.createFibre?.(hero) } catch { find('.fibre').hidden=true }
  const world = find('.world',views)
  const device = find('.device',views)
  let globe
  try { globe = window.createGlobe?.(hero) }
  catch { sky.hidden = true }
  views.hidden = false
  world.hidden = !globe
  optics.hidden = !fibre
  function syncPause(){
    const stopped=freeze.classList.contains('paused')
    fibre?.pause(stopped)
    freeze.title=stopped?'Lancer l’animation':'Mettre l’animation en pause'
    freeze.setAttribute('aria-label',freeze.title)
  }
  if (!globe) {
    freeze.classList.toggle('paused',still.matches)
    freeze.onclick=()=>freeze.classList.toggle('paused')
    still.addEventListener('change',()=>freeze.classList.toggle('paused',still.matches))
  }
  new MutationObserver(syncPause).observe(freeze,{attributes:true,attributeFilter:['class']})
  syncPause()

  // Les deux plans sont découpés dans le même repère. Seule la tranche
  // sous le pointeur s'ouvre, sans déplacer l'image sous les commandes.
  function release() {
    cancelAnimationFrame(follow)
    follow = 0
    clearTimeout(idle)
    if (!probing) return
    probing = false
    const before = plan.style.clipPath
    plan.style.removeProperty('clip-path')
    beam.style.removeProperty('opacity')
    play(plan, [{clipPath:before}, {clipPath:`inset(0 ${100-pointer}% 0 ${pointer}%)`}], 220)
    play(beam, [{opacity:.7},{opacity:0}], 170)
  }
  function probe() {
    follow = 0
    if (!probing) {
      probing = true
      plan.getAnimations().forEach(a => a.cancel())
      beam.getAnimations().forEach(a => a.cancel())
      play(plan, [{opacity:0},{opacity:1}], 155)
      play(beam, [{opacity:0},{opacity:.75}], 160)
    }
    const a = Math.max(0, pointer - 16), b = Math.max(0, 100 - pointer - 16)
    plan.style.clipPath = `inset(0 ${b}% 0 ${a}%)`
    beam.style.transform = `translateX(${pointer-34}%)`
    beam.style.opacity = '.75'
    clearTimeout(idle)
    idle = setTimeout(release, 1250)
  }
  board.addEventListener('pointermove', e => {
    if (pinned || still.matches || e.pointerType !== 'mouse' || sweep?.playState === 'running') return
    if (e.target.closest('button')) return release()
    const area = board.getBoundingClientRect()
    pointer = Math.max(0, Math.min(100, (e.clientX - area.left) * 100 / area.width))
    if (!follow) follow = requestAnimationFrame(probe)
  })
  board.addEventListener('pointerleave', release)

  function scan(open, first = false) {
    const start = first ? full : getComputedStyle(plan).clipPath
    release()
    plan.getAnimations().forEach(a => a.cancel())
    beam.getAnimations().forEach(a => a.cancel())
    hero.classList.toggle('plan', open)
    toggle.setAttribute('aria-pressed', open)
    const span = first ? 780 : 480
    const x = open ? 50 : -50
    const easing = 'cubic-bezier(.45,.06,.24,1)'
    sweep = play(plan, [{clipPath:start},{clipPath:open ? full : closed}], span, 0, easing)
    play(beam, [
      {transform:`translateX(${x}%)`,opacity:0},
      {opacity:1,offset:.12},
      {opacity:1,offset:.86},
      {transform:`translateX(${-x}%)`,opacity:0}
    ],span,0,easing)
  }
  function pulse() {
    if (still.matches) return
    // Relancer aussi après la fin des animations CSS, sans mesure forcée.
    signal.replaceChildren(...list('path,circle',signal).map(n => n.cloneNode()))
  }
  function display(next) {
    const previous=hero.dataset.scene
    if(next===previous)return
    const orbit=next==='globe', light=next==='fibre'
    const chapter=orbit ? 'globe' : light ? 'fibre' : 'device'
    const intro=find('.opening-copy')
    // Garder le titre du document et la hauteur d'origine pendant les transitions.
    intro.inert=!light
    for(const panel of list('.chapter'))panel.hidden=panel.dataset.for!==chapter
    if(previous && (previous==='fibre'||previous==='globe'||light||orbit)){
      const text=light?intro:find('.chapter:not([hidden])')
      play(text,[{opacity:0,transform:'translateY(22px)'},{opacity:1,transform:'none'}],580)
    }
    hero.dataset.scene=next
    board.inert=orbit || light
    sky.inert=!orbit
    globe?.show(orbit)
    fibre?.show(light)
    optics.setAttribute('aria-pressed',light)
    world.setAttribute('aria-pressed',orbit)
    device.setAttribute('aria-pressed',!light&&!orbit)
    pinned=next==='plan'
    toggle.textContent=pinned?'Voir la photo':'Vue technique'
    if(orbit || light) {
      release()
      hero.classList.remove('plan')
      toggle.setAttribute('aria-pressed','false')
    } else {
      prepare()
      scan(pinned,!pinned && previous!=='plan')
      pulse()
    }
  }
  // Précharger le commutateur dès le survol, le focus ou le premier contact.
  function prepare() {
    hero.classList.add('prepared')
    photo.loading = 'eager'
  }
  for (const control of [device,toggle]) {
    for (const event of ['pointerenter','focus','pointerdown']) {
      control.addEventListener(event,prepare,{once:true})
    }
  }

  toggle.onclick = () => display(pinned ? 'device' : 'plan')
  board.addEventListener('click', e => {
    if (e.target === photo) toggle.click()
  })
  // L'agrandissement suit la vue sélectionnée.
  find('.zoom', board).addEventListener('click', () => {
    const enlarged = find('dialog[open] .canvas img')
    if (pinned && enlarged) {
      enlarged.src = 'plan.svg'
      enlarged.alt = 'Vue technique du commutateur Ethernet et du port 09'
      find('dialog[open] figcaption').textContent = enlarged.alt
    }
  })
  // Défilement natif. L’épinglage ne s’active que si la scène tient en entier.
  const cover=hero.parentElement
  const scenes=[fibre && 'fibre',globe && 'globe','device'].filter(Boolean)
  const keys={fibre:optics,globe:world,device}
  let stride=0, step=-1, request=0
  function travel() {
    request=0
    if(!stride)return
    const position=Math.min(scenes.length-1,Math.max(0,scrollY/stride))
    const current=Math.round(position)
    if(position>.64 && !hero.classList.contains('prepared'))prepare()
    fibre?.move(Math.min(1,position*2))
    if(current!==step) {
      step=current
      display(scenes[step])
    }
    const distance=position-current
    hero.style.setProperty('--camera',String(1+distance*.29))
  }
  function sizeScene() {
    const fits=hero.offsetHeight+cover.offsetTop<=innerHeight+2
    const pin=fits && !still.matches && scenes.length>1
    stride=pin ? Math.round((hero.offsetHeight+cover.offsetTop)*.76) : 0
    cover.classList.toggle('tour',pin)
    cover.style.height=pin ? hero.offsetHeight+stride*(scenes.length-1)+'px' : ''
    if(!pin)hero.style.removeProperty('--camera')
    travel()
  }
  for(const [i,name] of scenes.entries())keys[name].onclick=()=>{
    if(hero.dataset.scene===name) {
      if(name==='globe')globe.locate()
      if(name==='fibre')fibre.boost()
      return
    }
    if(stride)window.scrollTo({top:i*stride,behavior:'instant'})
    display(name)
    step=i
    travel()
  }
  display(scenes[0])
  sizeScene()
  new ResizeObserver(sizeScene).observe(hero)
  still.addEventListener('change',sizeScene)
  addEventListener('resize',sizeScene)
  addEventListener('scroll',()=>{if(stride&&!request)request=requestAnimationFrame(travel)},{passive:true})


  // Le survol du nom relie son point au voyant. Sur téléphone, le faisceau
  // sort latéralement pour ne jamais traverser le texte de présentation.
  const signature = find('h1',hero)
  signature.setAttribute('aria-label',signature.textContent.trim())
  const bundle = document.createElementNS('http://www.w3.org/2000/svg','svg')
  bundle.setAttribute('class','bundle')
  bundle.setAttribute('aria-hidden','true')
  hero.append(bundle)
  function connect() {
    if (still.matches || !bundle.animate) return
    if (hero.dataset.scene==='fibre') return fibre.boost()
    if (hero.dataset.scene==='globe') {
      globe.boost()
      return
    }
    const base = hero.getBoundingClientRect()
    const dot = find('b',signature).getBoundingClientRect()
    const led = find('circle',signal).getBoundingClientRect()
    const x = dot.left+dot.width/2-base.left, y = dot.top+dot.height*.83-base.top
    const phone = matchMedia('(max-width:700px)').matches
    const endX = phone ? window.innerWidth+24 : led.left+led.width/2-base.left
    const endY = phone ? y-55 : led.top+led.height/2-base.top
    const w = endX-x, h = phone ? 72 : Math.min(w*.33,165)
    const strands = Array.from({length:22},(_,i) => {
      const strand = document.createElementNS(bundle.namespaceURI,'path')
      const phase = i/21*Math.PI
      const u = y-h*Math.sin(phase*1.1-.7)
      const v = endY+h*Math.cos(phase*1.6-.3)
      strand.setAttribute('d',`M${x} ${y}C${x+w*.31} ${u} ${x+w*.67} ${v} ${endX} ${endY}`)
      strand.setAttribute('pathLength','1')
      return strand
    })
    bundle.replaceChildren(...strands)
    strands.forEach((s,i) => play(s, [
      {strokeDashoffset:1,opacity:.04},
      {strokeDashoffset:0,opacity:.92,offset:.46},
      {strokeDashoffset:0,opacity:.64,offset:.57},
      {strokeDashoffset:-1,opacity:0}
    ],1130,i*11,'ease-in-out'))
    if (!phone) pulse()
  }
  signature.addEventListener('pointerenter',e => { if (e.pointerType==='mouse') connect() })
  signature.addEventListener('pointerdown',e => { if (e.pointerType!=='mouse') connect() })
  find('header .logo').addEventListener('pointerenter',e => { if (e.pointerType==='mouse' && scrollY<90) connect() })

  // Une petite onde suit les lettres survolées, sans modifier la chasse.
  function lettering(line) {
    const word = line.firstChild
    if (!word || word.nodeType !== Node.TEXT_NODE) return []
    const letters = Array.from(word.textContent, c => {
      const glyph = document.createElement('i')
      glyph.className = 'glyph'
      glyph.textContent = c
      return glyph
    })
    word.replaceWith(...letters)
    for (const glyph of letters) {
      glyph.addEventListener('pointerenter', e => {
        if (e.pointerType !== 'mouse' || still.matches) return
        play(glyph,[
          {transform:'none'},
          {transform:'translateY(-.075em) rotate(-3deg)',color:'#91baff',offset:.32},
          {transform:'none'}
        ],460,0,'ease-in-out')
      })
    }
    return letters
  }
  for (const [i,line] of list('.hero h1 span').entries()) {
    const letters = lettering(line)
    letters.forEach((g,j) => play(g, [
      { transform:'translateY(80%) rotate(9deg)' },
      { transform:'none' }
    ], 550, 70*i + j*25))
  }

  function onceVisible(el, callback, threshold = .15) {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      callback()
    }, {threshold})
    observer.observe(el)
  }
  for (const heading of list('#stage h2,#profil h2')) {
    onceVisible(heading, () => play(heading, [
      {clipPath:'inset(0 0 95% 0)', transform:'translateY(.3em)'},
      {clipPath:'inset(-10%)', transform:'none'}
    ],610))
  }

  // Les chiffres finals sont ceux du HTML. Les crans ne durent que le temps de l'entrée.
  const totals = find('.volumes')
  onceVisible(totals, () => {
    if (still.matches || !totals.animate) return
    const wheels = list('strong', totals)
    wheels.forEach((value,i) => {
      const number = value.textContent
      value.setAttribute('aria-label',number)
      value.replaceChildren(...Array.from(number,(d,j) => {
        const drum = document.createElement('span')
        drum.className = 'drum'
        drum.setAttribute('aria-hidden','true')
        const digit = document.createElement('span')
        digit.textContent = d
        const count = 4+j*3
        digit.dataset.route = Array.from({length:count}, (_,k) => (10 + +d - count + k)%10).join('\n')
        drum.append(digit)
        play(digit, [
          { transform:'translateY('+count*100+'%)' },
          { transform:'translateY(-3%)',offset:.91 },
          { transform:'none' }
        ],710+100*j,65*i,'cubic-bezier(.2,.6,.23,1)')
        return drum
      }))
    })
  }, .32)

  // Synchroniser le schéma, les renvois et la sélection tactile.
  function assemble(plate) {
    if (still.matches) return
    const svg = find('.board',plate)
    const shape = svg.classList[1]
    list('.unit',svg).forEach((el,i) => {
      const poses = {
        administrer:'translateY(' + (i*95-84) + 'px) scale(.93)',
        connecter:'translate(' + (i<2 ? -32 : 32) + 'px,-16px)',
        programmer:'translate(-52px,24px) scale(.7)',
        securiser:'translateY(-52px) scale(.82)',
        surveiller:i===3 ? 'scale(.68)' : 'translateY(-30px)',
        poste:i ? 'translateY(-70px)' : 'translateY(45px)',
        carnot:'translateY(-45px) scale(.68)'
      }
      play(el,[{transform:poses[shape],opacity:.15},{transform:'none',opacity:1}],490,i*62)
    })
    list('.svg-note',svg).forEach((el,i) => play(el, [
      {opacity:0,transform:'translateX(-12px)'},{opacity:1,transform:'none'}
    ],370,150+i*54))
    list('.island>path',svg).forEach((el,i) => play(el, [
      {strokeWidth:6,strokeDashoffset:100},{strokeWidth:2,strokeDashoffset:0}
    ],680,i*64))
    list('.wire',svg).forEach((wire,i) => {
      if (shape==='connecter' && i===1) return
      const path = find('.spark',wire)
      const packet = find('.packet',wire) || path.cloneNode()
      packet.setAttribute('class','packet')
      wire.append(packet)
      play(path,[{strokeDashoffset:100},{strokeDashoffset:0}],610,i*52)
      play(packet,[
        {strokeDashoffset:6,opacity:1}, {strokeDashoffset:-101,opacity:1}
      ],650,124+i*64,'ease-in-out')
    })
  }
  const stage = find('#stage .wrap')
  const rail = document.createElementNS('http://www.w3.org/2000/svg','svg')
  const route = document.createElementNS(rail.namespaceURI,'path')
  rail.setAttribute('class','stage-lead')
  rail.setAttribute('aria-hidden','true')
  route.setAttribute('pathLength','1')
  rail.append(route)
  stage.append(rail)
  for (const group of list('.preview')) {
    const nav = find('.list',group)
    const targets = list('a',nav)
    const views = list('.plate',group)
    const deck = find('.plates',group)
    const missions = nav.classList.contains('missions')
    const runner = document.createElement('i')
    runner.className = 'runner'
    runner.setAttribute('aria-hidden','true')
    nav.prepend(runner)
    const controls = document.createElement('div')
    controls.className = 'row-switch'
    controls.innerHTML = '<button aria-label="Schéma précédent">←</button><output></output><button aria-label="Schéma suivant">→</button>'
    deck.after(controls)
    const caption = find('output',controls)
    let selected = 0, visible = false
    function position() {
      const item = targets[selected]
      const middle = missions ? item.offsetHeight/2 : 0
      const y = item.offsetTop + middle
      if (missions) {
        const width = rail.getBoundingClientRect().width
        const distance = nav.getBoundingClientRect().top + y - stage.getBoundingClientRect().top - 10
        const previous = rail.height.baseVal.value
        rail.setAttribute('height',distance)
        route.setAttribute('d','M'+width+' 0v9L0 '+(9+width)+'V'+distance)
        if (previous>0 && Math.abs(previous-distance)>1) {
          play(route,[{transform:'scaleY('+(previous/distance)+')'},{transform:'none'}],390)
        }
      } else {
        runner.style.height = item.offsetHeight+'px'
      }
      runner.style.transform = 'translateY('+y+'px)'
    }
    function select(index, force = false) {
      const changed = index !== selected
      selected = index
      targets.forEach((a,i) => a.classList.toggle('current',i===index))
      views.forEach((plate,i) => plate.classList.toggle('on',i===index))
      const label = targets[index].cloneNode(true)
      list('em,span,.meter',label).forEach(n => n.remove())
      caption.textContent = label.textContent
      if(visible || changed) position()
      if (visible && (changed || force)) assemble(views[index])
    }
    // site.js gère déjà le survol, le focus et le premier appui des liens.
    new MutationObserver(() => {
      const current = views.findIndex(plate => plate.classList.contains('on'))
      if (current>=0 && current!==selected) select(current)
    }).observe(deck,{subtree:true,attributes:true,attributeFilter:['class']})
    function step(n) { select((selected+n+views.length)%views.length) }
    controls.firstChild.onclick = () => step(-1)
    controls.lastChild.onclick = () => step(1)
    let origin
    deck.addEventListener('pointerdown',e => {
      if (e.isPrimary && e.pointerType==='touch') origin = e.clientX
    })
    deck.addEventListener('pointercancel',() => {origin = undefined})
    deck.addEventListener('pointerup',e => {
      if (e.isPrimary && origin != null && Math.abs(e.clientX-origin)>36) step(e.clientX<origin ? 1 : -1)
      origin = undefined
    })
    const layoutRows = new ResizeObserver(position)
    layoutRows.observe(group)
    if (missions) layoutRows.observe(stage)
    select(0)
    onceVisible(nav, () => {
      targets.forEach((el,i) => play(el,[
        {opacity:.55,transform:'translateX(18px)'},{opacity:1,transform:'none'}
      ],430,i*54))
      if (missions) {
        rail.style.strokeDashoffset = 0
        play(route,[{strokeDashoffset:1},{strokeDashoffset:0}],580)
      }
    })
    onceVisible(deck,() => {
      visible = true
      select(selected,true)
      play(deck,[{clipPath:'inset(0 90% 0 0)'},{clipPath:'inset(0)'}],560)
    })
  }

  const timeline = find('.chronology .choices')
  function track() {
    const point = find('[aria-pressed=true]',timeline)
    const vertical = getComputedStyle(timeline).flexDirection === 'column'
    timeline.style.setProperty('--route',(vertical ? point.offsetTop+point.offsetHeight/2 : point.offsetLeft+5)+'px')
  }
  new ResizeObserver(track).observe(timeline)
  new MutationObserver(track).observe(timeline,{subtree:true,attributes:true,attributeFilter:['aria-pressed']})

  // Filaments dessinés depuis le point du nom. Chaque impulsion s'amortit
  // puis le dessin reste fixe. Aucun rendu continu en dehors du pied de page.
  const footer = find('footer')
  const point = find('h2 b',footer)
  const fibers = document.createElement('canvas')
  fibers.setAttribute('aria-hidden','true')
  footer.prepend(fibers)
  const ctx = fibers.getContext('2d')
  let running = 0, inside = false, width, height, y0, t0, reach = 0
  function layout() {
    const rect = footer.getBoundingClientRect()
    const dot = point.getBoundingClientRect()
    width = Math.ceil(rect.right-dot.right + dot.width/2)
    height = Math.min(Math.round(rect.height), Math.round((dot.bottom-rect.top)*1.8))
    if (width<20 || !height) return
    const ratio = Math.min(2,devicePixelRatio)
    fibers.width = width*ratio
    fibers.height = height*ratio
    fibers.style.width = width+'px'
    fibers.style.height = height+'px'
    y0 = dot.top-rect.top + dot.height*.77
    ctx.setTransform(ratio,0,0,ratio,0,0)
    draw(performance.now())
  }
  function draw(time) {
    cancelAnimationFrame(running)
    running = 0
    if (!inside || width<20) return
    const t = still.matches ? 1 : Math.min(1, Math.max(0,(time-t0)/2600))
    const fade = (1-t)**2
    const strength = Math.min(width*.24,height*.29)
    ctx.clearRect(0,0,width,height)
    ctx.globalCompositeOperation = 'lighter'
    const strands = width < 250 ? 23 : 45
    for (let i=0; i<strands; i++) {
      const k = i/(strands-1)
      const phase = k*3.6
      const lift = fade*(reach + .65*Math.sin(phase+t*10))
      const first = y0-strength*(1.9*Math.sin(phase-.9)+lift)
      const last = y0+strength*(1.46*Math.cos(phase+.4)-lift)
      const end = y0+strength*(1.85*(k-.5)+.78*Math.sin(phase*1.6)+lift*.3)
      ctx.beginPath()
      ctx.moveTo(0,y0)
      ctx.bezierCurveTo(width*.36,first,width*.61,last,width+1,end)
      ctx.strokeStyle = i%8 ? 'rgba(95,149,255,.48)' : 'rgba(188,167,255,.8)'
      ctx.lineWidth = i%8 ? .75 : 1.15
      ctx.stroke()
      if (t===1 || i%3) continue
      const u = Math.min(1, Math.max(0,t*1.8-k*.7)), v=1-u
      const x = width*u*(1.08*v*v+1.83*v*u+u*u)
      const y = v*v*v*y0+3*v*u*(v*first+u*last)+u*u*u*end
      ctx.fillStyle = '#d1e4ff'
      ctx.beginPath()
      ctx.arc(x,y,1.8,0,Math.PI*2)
      ctx.fill()
    }
    if (t<1) running = requestAnimationFrame(draw)
  }
  function wave(amount) {
    if (still.matches || !inside) return
    reach = amount
    t0 = performance.now()
    if (!running) running = requestAnimationFrame(draw)
  }
  if (ctx) {
    new ResizeObserver(layout).observe(footer)
    new IntersectionObserver(([entry]) => {
      inside = entry.isIntersecting
      if (inside) {
        t0 = performance.now()
        layout()
      } else cancelAnimationFrame(running)
    },{threshold:.15}).observe(footer)
    footer.addEventListener('pointermove',e => {
      if (e.pointerType === 'mouse') wave(.9-1.8*(e.clientY-footer.getBoundingClientRect().top)/height)
    })
    footer.addEventListener('pointerdown',() => wave(1))
    footer.addEventListener('focusin',() => wave(.5))
    // Éviter de forcer le calcul du document avant sa première image.
    document.fonts.addEventListener('loadingdone',()=>{if(inside)layout()})
  }
  still.addEventListener('change', () => {
    if (still.matches) {
      release()
      document.getAnimations().filter(a => a.id==='accueil').forEach(a => a.cancel())
      board.style.removeProperty('--rx')
      board.style.removeProperty('--ry')
    }
    if (ctx && inside) layout()
  })
})()
