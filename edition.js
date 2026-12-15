// Interactions communes aux douze pages. Aucune requête au survol ni au défilement.
;(() => {
  const root = document.documentElement
  const $ = (s,p=document) => p.querySelector(s)
  const all = (s,p=document) => Array.from(p.querySelectorAll(s))
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const fine = matchMedia('(hover: hover) and (pointer: fine)')
  const limit = (x,lo=0,hi=1) => Math.min(hi,Math.max(lo,x))
  const curtain = $('.curtain')
  function openSite() {
    root.classList.remove('opening')
    curtain?.remove()
  }
  if (curtain) {
    document.addEventListener('keydown',openSite,{once:true})
    document.addEventListener('pointerdown',openSite,{once:true})
    setTimeout(openSite,1050)
  }
  // Ne pas animer la restauration de l'historique, ni les ancres d'arrivée.
  window.addEventListener('pageshow',() => requestAnimationFrame(() => root.classList.remove('recovering')))
  window.addEventListener('pagehide',() => root.classList.add('recovering'))

  const tone = $('.tone')
  function themeLabel() {
    const day = root.dataset.tone==='day'
    tone.title = day ? 'Activer le thème sombre' : 'Activer le thème clair'
    tone.setAttribute('aria-label',tone.title)
    $('meta[name=theme-color]').content = day ? '#faf9f4' : '#080b0f'
  }
  themeLabel()
  tone.onclick = () => {
    const change = () => {
      root.dataset.tone = root.dataset.tone==='day' ? 'night' : 'day'
      try { localStorage.setItem('ld:theme',root.dataset.tone) } catch {}
      themeLabel()
    }
    if (motion.matches || !document.startViewTransition) return change()
    const {x,y,width,height} = tone.getBoundingClientRect()
    root.style.setProperty('--tx',x+width/2+'px')
    root.style.setProperty('--ty',y+height/2+'px')
    root.classList.add('changing')
    document.startViewTransition(change).finished.finally(() => root.classList.remove('changing'))
  }

  const panel = $('#directory')
  const trigger = $('#menu')
  trigger.onclick = () => {
    panel.showModal()
    trigger.setAttribute('aria-expanded','true')
    $('.exit',panel).focus({preventScroll:true})
  }
  const hidePanel = () => {
    if (!panel.open) return
    if (motion.matches || !panel.animate) return panel.close()
    const out = panel.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateY(-18px)'}],
      {duration:185,easing:'ease-in'})
    out.onfinish=()=>panel.close()
  }
  $('.exit',panel).onclick=hidePanel
  panel.addEventListener('click',e => { if(e.target.closest('a')) panel.close() })
  panel.addEventListener('close',()=>trigger.setAttribute('aria-expanded','false'))

  // Un seul observateur pour les entrées. Les textes restent présents avant le déclenchement.
  const entrance = new IntersectionObserver(entries => {
    for(const entry of entries) if(entry.isIntersecting) {
      entry.target.classList.add('seen')
      entrance.unobserve(entry.target)
    }
  },{rootMargin:'0px 0px -6% 0px'})
  all('.next,.prose h2,.documents h2,#categories .list').forEach(el=>entrance.observe(el))

  const ribbon = $('.ticker')
  if (ribbon) {
    const key=$('button',ribbon)
    key.onclick=()=>{
      const stopped=ribbon.classList.toggle('paused')
      key.textContent=stopped?'▷':'Ⅱ'
      key.setAttribute('aria-label',stopped?'Relancer le bandeau':'Suspendre le bandeau')
    }
    new IntersectionObserver(([entry])=>{
      ribbon.classList.toggle('idle',!entry.isIntersecting)
    }).observe(ribbon)
  }

  // Sur grand écran la piste suit le défilement natif. Un geste horizontal
  // et les flèches remplacent l'épinglage sur mobile, au zoom ou en mouvement réduit.
  const gallery = $('#projets')
  if (gallery) {
    // Un paquet lumineux se superpose au tracé de chaque liaison existante.
    for(const wire of all('.project-art .wire',gallery)) {
      const spark=$('.spark',wire).cloneNode()
      spark.setAttribute('class','thread')
      wire.append(spark)
    }
    const rail = $('.window',gallery)
    const slides = all('.frame',rail)
    const controls = all('.transport button',gallery)
    const counter = $('.transport em',gallery)
    const total = slides.length
    const wide = matchMedia('(min-width:901px) and (min-height:681px)')
    let index=-1, top=0, travel=0, anchored=false, frame=0, previous=-1
    function render() {
      frame=0
      const step = anchored ? limit((scrollY-top)/travel)*(total-1) : limit(rail.scrollLeft/Math.max(1,rail.clientWidth),0,total-1)
      if (previous===step) return
      previous=step
      if (anchored) gallery.style.setProperty('--slide',(-100*step)+'%')
      gallery.style.setProperty('--travelled',(100*step)+'%')
      const next=Math.round(step)
      if(index===next) return
      index=next
      slides.forEach((s,i)=>s.classList.toggle('is-current',i===index))
      controls[0].disabled=index===0
      controls[1].disabled=index===total-1
      counter.textContent=String(index+1).padStart(2,'0')+' / '+String(total).padStart(2,'0')
    }
    function queue() { if (!frame) frame=requestAnimationFrame(render) }
    function measure() {
      const was=anchored
      anchored=wide.matches&&!motion.matches
      gallery.classList.toggle('anchored',anchored)
      const height=$('.pin',gallery).offsetHeight
      travel=Math.round(height*.81)*(total-1)
      gallery.style.height=anchored ? (height+travel)+'px' : ''
      top=gallery.getBoundingClientRect().top+scrollY-62
      if (was!==anchored) rail.scrollLeft=anchored?0:Math.max(index,0)*rail.clientWidth
      previous=-1
      queue()
    }
    function go(i,direct=false) {
      i=limit(i,0,total-1)
      const behavior=direct || motion.matches ? 'instant' : 'smooth'
      if(anchored) window.scrollTo({top:top+travel*i/(total-1),behavior})
      else rail.scrollTo({left:i*rail.clientWidth,behavior})
    }
    controls.forEach((key,i)=> key.onclick=()=>go(index+(i?1:-1)))
    slides.forEach((slide,i)=>slide.addEventListener('focusin',e=>{
      if(e.target.matches(':focus-visible') && (i!==index||Math.abs(i-previous)>.05)) go(i,true)
    }))
    gallery.addEventListener('keydown',e=>{
      if(!['ArrowLeft','ArrowRight'].includes(e.key))return
      e.preventDefault()
      const next=limit(index+(e.key==='ArrowRight'?1:-1),0,total-1)
      go(next,true)
      $('a',slides[next]).focus({preventScroll:true})
    })
    addEventListener('scroll',()=>{if(anchored)queue()},{passive:true})
    rail.addEventListener('scroll',()=>{if(!anchored)queue()},{passive:true})
    const observer=new ResizeObserver(measure)
    for (const section of [$('.cover'),$('#stage'),$('.pin',gallery)]) observer.observe(section)
    for (const rule of [motion,wide]) rule.addEventListener('change',measure)
    window.addEventListener('pageshow',e=>{if(e.persisted)measure()})
    // Le premier calcul est groupé avec les autres ResizeObserver.
  }

  // Curseur complémentaire. Le pointeur système et la sélection de texte restent disponibles.
  const halo=document.createElement('div')
  const glow=document.createElement('div')
  halo.className='halo'
  glow.className='ambient'
  document.body.append(halo,glow)
  let x=0,y=0,tx=0,ty=0,flying=0,magnet=null,card=null,rect,photoRect
  const allowed=()=>fine.matches&&!motion.matches
  function move() {
    flying=0
    if(!allowed())return
    x+=(tx-x)*.24
    y+=(ty-y)*.24
    halo.style.translate=x+'px '+y+'px'
    glow.style.translate=x+'px '+y+'px'
    if(magnet) {
      const u=limit((tx-rect.x)/rect.width)-.5
      const v=limit((ty-rect.y)/rect.height)-.5
      magnet.style.translate=(u*12)+'px '+(v*9)+'px'
    }
    if(card) {
      const u=limit((tx-photoRect.x)/photoRect.width)
      const v=limit((ty-photoRect.y)/photoRect.height)
      card.style.setProperty('--pitch',(4-8*v)+'deg')
      card.style.setProperty('--yaw',(10*u-5)+'deg')
      card.style.setProperty('--x',100*u+'%')
      card.style.setProperty('--y',100*v+'%')
    }
    if(Math.abs(x-tx)+Math.abs(y-ty)>.25) flying=requestAnimationFrame(move)
  }
  function release() {
    if(magnet) magnet.style.removeProperty('translate')
    if(card) for(const key of ['--pitch','--yaw','--x','--y'])card.style.removeProperty(key)
    card=magnet=null
  }
  function rest() {
    release()
    halo.classList.remove('in')
    glow.hidden=true
    cancelAnimationFrame(flying)
    flying=0
  }
  document.addEventListener('pointermove',ev=>{
    if(!allowed() || ev.pointerType!=='mouse' || ev.target.closest('dialog,input,textarea,select,iframe'))return rest()
    tx=ev.clientX
    ty=ev.clientY
    if(!halo.classList.contains('in')) {
      x=tx
      y=ty
      halo.classList.add('in')
      glow.hidden=false
    }
    const hot=ev.target.closest('button,a,summary,.rotate,abbr')
    const button=hot?.matches('.bar .contact,.tone,.actions .btn,.compose .btn,.transport button')?hot:null
    const image=ev.target.closest('.project-art,.stageboard,.next svg,.documents figure>div')
    if(button!==magnet || image!==card) {
      release()
      magnet=button
      card=image
      if(card) photoRect=card.getBoundingClientRect()
      if(magnet) rect=magnet.getBoundingClientRect()
    }
    const kind=card?'project':hot?.matches('button,summary,.rotate')?'key':hot?'link':''
    if(halo.dataset.over!==kind)halo.dataset.over=kind
    if(!flying)flying=requestAnimationFrame(move)
  },{passive:true})
  document.documentElement.addEventListener('pointerleave',rest)
  window.addEventListener('blur',rest)
  window.addEventListener('scroll',rest,{passive:true})
  motion.addEventListener('change',rest)
  fine.addEventListener('change',rest)
  rest()

  // Décodage bref des libellés, sur une copie muette pour les lecteurs d'écran.
  for(const a of all('.directory-links a span,.bar nav a')) {
    const original=a.textContent
    const code='0123456789ABCDEF↗'
    let tick=0
    function scramble() {
      if(!allowed()||tick)return
      const ghost=document.createElement('span')
      ghost.setAttribute('aria-hidden','true')
      ghost.className='decoded'
      a.classList.add('decoding')
      a.append(ghost)
      let n=0
      tick=setInterval(()=>{
        const locked=Math.floor(n*original.length/8)
        ghost.textContent=Array.from(original,(letter,i)=>i<locked||letter===' '?letter:code[Math.floor(Math.random()*code.length)]).join('')
        if(n++>=8 || !allowed()) {
          clearInterval(tick)
          tick=0
          ghost.remove()
          a.classList.remove('decoding')
        }
      },28)
    }
    a.addEventListener('pointerenter',scramble)
  }

  // Deux contrats explicites : copie locale, ou POST sur l'URL configurée.
  const composer=$('.compose')
  const form=$('form',composer)
  const fields=all('input,textarea[name]',form)
  const output=$('output',form)
  const submit=$('button',form)
  const fallback=$('.fallback',form)
  composer.hidden=false
  const hints={
    name:'Indiquez au moins deux caractères.',
    email:'Indiquez une adresse e-mail valide.',
    message:'Écrivez au moins dix caractères.'
  }
  function valid(field) {
    const ok=field.validity.valid && field.value.trim().length>=Math.max(field.minLength,1)
    field.setAttribute('aria-invalid',!ok)
    field.parentElement.querySelector('i').textContent=ok?'':hints[field.name]
    return ok
  }
  fields.forEach(field=>{
    field.addEventListener('blur',()=>valid(field))
    field.addEventListener('input',()=>{
      if(field.value || field.hasAttribute('aria-invalid'))valid(field)
      output.classList.remove('done')
      output.textContent=''
      fallback.hidden=true
    })
  })
  form.onsubmit=async e=>{
    e.preventDefault()
    const invalid=fields.filter(field=>!valid(field))
    if(invalid.length){invalid[0].focus();return}
    const data=new FormData(form)
    const endpoint=form.dataset.endpoint
    const message=data.get('message').trim()+'\n\n'+data.get('name').trim()+'\n'+data.get('email').trim()
    submit.disabled=true
    output.classList.remove('done')
    output.textContent=endpoint?'Envoi en cours…':'Copie en cours…'
    try {
      if(endpoint) {
        const response=await fetch(endpoint,{method:'POST',body:data,headers:{Accept:'application/json'},signal:AbortSignal.timeout(15000)})
        if(!response.ok)throw new Error('Envoi refusé')
        output.textContent='Message envoyé.'
        form.reset()
      } else {
        await navigator.clipboard.writeText(message)
        output.textContent='Message copié. Il reste à l’envoyer dans votre messagerie.'
      }
      output.classList.add('done')
    } catch {
      output.textContent=endpoint?'Envoi non confirmé. Votre texte est conservé.':'Copiez le texte sélectionné dans votre messagerie.'
      fallback.value=message
      fallback.hidden=false
      fallback.focus()
      fallback.select()
    } finally {submit.disabled=false}
  }
})()

