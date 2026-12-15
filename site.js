const $=(s,el=document)=>el.querySelector(s), all=(s,el=document)=>Array.from(el.querySelectorAll(s))
const root=document.documentElement, page=document.body.dataset.page
// Le choix explicite de lecture vaut pour toutes les pages de cet onglet.
// En son absence on suit la préférence d'accessibilité du système.
const playback = (() => {
  const system=matchMedia('(prefers-reduced-motion: reduce)')
  const control=new EventTarget()
  const key='ld:motion'
  function read() {
    try { return sessionStorage.getItem(key) } catch { return null }
  }
  // Les scènes épinglées changent la hauteur de l'accueil. Mémoriser le
  // bloc à l'écran et, si nécessaire, la scène qui doit rester sélectionnée.
  function bookmark(){
    const sections=all('main > section, main > .ticker, footer')
    const section=sections.reverse().find(el=>el.getBoundingClientRect().top<=innerHeight*.32)
    if(!section)return
    const panel=$('.hero,.pin',section)
    const top=(panel||section).getBoundingClientRect().top
    const scenes=panel?all('.frame, .views button[aria-pressed]:not([hidden])',panel):[]
    const index=scenes.findIndex(el=>el.matches('.is-current,[aria-pressed=true]'))
    return ()=>{
      const distance=section.matches('.tour,.anchored') && index>0
        ? (section.offsetHeight-panel.offsetHeight)*index/(scenes.length-1) : 0
      const delta=section.getBoundingClientRect().top-top+distance
      if(Math.abs(delta)>.5)window.scrollBy({top:delta,behavior:'instant'})
    }
  }
  function apply(value) {
    const off=value===null ? system.matches : value==='off'
    if(control.matches===off)return
    const restore=page==='index' && control.matches!==undefined ? bookmark() : null
    control.matches=off
    root.classList.toggle('quiet',off)
    control.dispatchEvent(new Event('change'))
    restore?.()
  }
  control.toggle=()=>{
    const choice=control.matches?'on':'off'
    try { sessionStorage.setItem(key,choice) } catch {}
    apply(choice)
  }
  system.addEventListener('change',()=>{
    try { sessionStorage.removeItem(key) } catch {}
    apply(null)
  })
  window.addEventListener('pageshow',e=>{if(e.persisted)apply(read())})
  apply(read())
  const button=document.createElement('button')
  button.type='button'
  button.className='motion-control'
  button.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21"><circle cx="12" cy="12" r="9.3" fill="none" stroke="currentColor" stroke-width="1.45"/><path d="M9.3 8.5v7m5.4-7v7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 7.8 16.4 12 10 16.2Z" fill="currentColor"/></svg>'
  $('.bar-tools').prepend(button)
  const buttons=all('.motion-control,.hero .freeze')
  function reflect(){
    for(const b of buttons){
      b.classList.toggle('paused',control.matches)
      b.title=control.matches?'Lancer les animations':'Mettre les animations en pause'
      b.setAttribute('aria-label',b.title)
    }
  }
  buttons.forEach(b=>b.onclick=control.toggle)
  control.addEventListener('change',reflect)
  reflect()
  return control
})()
const reduced=playback, narrow=matchMedia('(max-width:700px)')
const ease='cubic-bezier(.19,.81,.26,1)'
function animate(el,steps,time=360,delay=0){
 if(!el||reduced.matches||!el.animate)return
 el.getAnimations().filter(a=>a.id==='local').forEach(a=>a.cancel())
 el.animate(steps,{id:'local',duration:time,delay,easing:ease,fill:'backwards'})
}
function listen(el,callback){
 el.addEventListener('focusin',callback)
 el.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')callback(e)})
}
const storage={
 get(key){try{return JSON.parse(sessionStorage.getItem('ld:'+key))}catch{return null}},
 set(key,v){try{sessionStorage.setItem('ld:'+key,JSON.stringify(v))}catch{}}
}
const menu=$('#menu'),nav=$('#nav')
function toggle(open){
 const panel=$('#directory')
 if(open&&!panel.open)panel.showModal()
 if(!open&&panel.open)panel.close()
}
function indicator(el,item=$('[aria-current]',el)){
 el.style.setProperty('--x',(item?.offsetLeft||0)+'px')
 el.style.setProperty('--w',(item?.offsetWidth||0)+'px')
}
for(const a of all('nav a'))listen(a,()=>indicator(nav,a))
nav.onpointerleave=nav.onfocusout=()=>indicator(nav)
const toc=$('aside details')
function compact(){if(toc)toc.open=!narrow.matches}
compact()
narrow.addEventListener('change',compact)
if(toc)toc.onclick=e=>{
 if(narrow.matches&&e.target.closest('a'))toc.open=false
}
const seen=new IntersectionObserver(entries=>{
 for(const item of entries)if(item.isIntersecting){
  item.target.classList.add('seen')
  seen.unobserve(item.target)
 }
},{threshold:.1})
all('.reveal,.finish,.console').forEach(el=>seen.observe(el))
let positions=[],markers=[],frame=0,last,current,limit=1
function activeAt(rows,y){
 let l=0,r=rows.length
 while(l<r){const i=(l+r)>>1;if(rows[i][0]<=y)l=i+1;else r=i}
 return rows[Math.max(0,l-1)]?.[1]
}
function measure(){
 indicator(nav)
 if($('.tabs'))indicator($('.tabs'))
 positions=all('aside details a').map(a=>[document.getElementById(a.hash.slice(1)).getBoundingClientRect().top+scrollY,a])
 markers=all('.prose h4,.prose h3,.prose h2').map(el=>[el.getBoundingClientRect().top+scrollY,el])
 if($('.trace')){
  const w=$('.hero').clientWidth
  $('.trace path').setAttribute('d','M0 0 V25 Q0 32 8 32 H'+(w*.39)+' l28 28 H'+(w*.73))
 }
 const lengths=all('article:has(h4)').map(a=>{
  const h=all('h4',a)
  return [a,h[0].offsetTop+h[0].offsetHeight/2,h.at(-1).offsetTop-h[0].offsetTop]
 })
 lengths.forEach(([a,x,y])=>{a.style.setProperty('--a',x+'px');a.style.setProperty('--b',y+'px')})
 limit=Math.max(1,root.scrollHeight-innerHeight)
 tick()
}
let followIndex=()=>{}
function tick(){
 frame=0
 root.classList.toggle('compact',scrollY>94)
 root.style.setProperty('--progress',Math.min(1,scrollY/limit))
 followIndex()
 if(!toc)return
 const a=activeAt(positions,scrollY+156),marker=activeAt(markers,scrollY+Math.max(160,innerHeight*.28))
 if(a!==last||marker!==current){
  last?.classList.remove('active')
  a?.classList.add('active')
  last=a
  current?.classList.remove('current')
  current=marker
  const heading=current?.closest('article')?.querySelector('h3')?.textContent?.split(' — ')[0]||''
  $('.track-title',toc.parentElement).textContent=heading
  if(current?.tagName==='H4')current.classList.add('current')
  $('summary span',toc).textContent=[a?.textContent,current?.tagName==='H4'?current.textContent.replace(/\s*:$/,''):''].filter(Boolean).join(' · ')
 }
}
addEventListener('scroll',()=>{if(!frame)frame=requestAnimationFrame(tick)},{passive:true})
addEventListener('resize',()=>{toggle(false);measure()})
if($('.print'))$('.print').onclick=()=>print()
async function copy(el,value,success){
 clearTimeout(el.notice)
 el.dataset.label??=el.textContent
 try{
  await navigator.clipboard.writeText(value)
  el.textContent=success
 }catch{
  const fallback=document.createElement('input')
  fallback.readOnly=true
  fallback.value=value
  fallback.setAttribute('aria-label','Adresse à copier')
  el.after(fallback)
  fallback.select()
  fallback.onblur=()=>fallback.remove()
 }
 el.notice=setTimeout(()=>el.textContent=el.dataset.label,2100)
}
for(const a of all('.copylink')){
 a.setAttribute('aria-live','polite')
 a.onclick=()=>copy(a,a.href,'Lien copié ✓')
}
const profile=$('.copyprofile')
profile.setAttribute('aria-live','polite')
profile.onclick=()=>copy(profile,$('.contacts a').href,'Adresse copiée ✓')
for(const scene of all('[data-state]')){
 const buttons=all('.choices button',scene)
 const render=(i,play=false)=>{
  scene.dataset.state=i
  buttons.forEach((b,j)=>b.setAttribute('aria-pressed',j===i))
  all('.panel',scene).forEach((el,j)=>el.hidden=i!==j)
  all('.unit,.island,.wire,.cluster,.lanes>div',scene).forEach(el=>{
   const active=scene.matches('.carnot')&&el.matches('.wire')?(i===0||el.classList.contains('u'+(i-1))):el.classList.contains('u'+i)||i===2&&el.matches('.cluster')
   el.classList.toggle('active',active)
   if(!active||!play)return
   if(el.matches('.wire'))animate($('.spark',el),[{strokeDashoffset:100},{strokeDashoffset:0}],720)
   if(el.matches('.cluster'))all('span',el).forEach((x,j)=>animate(x,[{transform:'translateY(-24px)',opacity:.1},{transform:'none',opacity:1}],400,90*j))
  })
  if(play){
   const chain=$('.board.programmer',scene)
   if(chain)animate($('.spark',chain),[{strokeDashoffset:100},{strokeDashoffset:100-i*50}],670)
   if($('.surveiller',scene))all('.flow strong',scene).forEach((s,j)=>animate(s,[{background:'#ac401f'},{background:'#27333d'}],450,j*110))
   animate($('.panel:not([hidden])',scene),[{opacity:.25,transform:'translateY(6px)'},{opacity:1,transform:'none'}])
  }
 }
 buttons.forEach((b,i)=>{
  b.onclick=()=>render(i,true)
  if(scene.matches('.chronology'))listen(b,()=>{if(+scene.dataset.state!==i)render(i,true)})
 })
 render(0)
}
for(const parent of all('.preview')){
 const plates=all('.plate',parent)
 for(const a of all('[data-preview]',parent)){
  const show=()=>plates.forEach((el,i)=>el.classList.toggle('on',i===+a.dataset.preview))
  // Le défilement au clavier peut déplacer une autre ligne sous le curseur.
  a.addEventListener('focusin',show)
  a.addEventListener('pointermove',ev=>{
   if(ev.pointerType!=='touch'&&!plates[+a.dataset.preview].classList.contains('on'))show()
  })
  a.addEventListener('pointerdown',show)
 }
}
const tilt=$('.tilt')
if(tilt){
 let idle
 const reset=()=>{tilt.style.setProperty('--rx','0deg');tilt.style.setProperty('--ry','0deg')}
 $('.hero').onpointermove=e=>{
  if(reduced.matches||e.pointerType!=='mouse'||narrow.matches)return
  const rect=e.currentTarget.getBoundingClientRect()
  tilt.style.setProperty('--rx',5*(.5-(e.clientY-rect.top)/rect.height)+'deg')
  tilt.style.setProperty('--ry',5*((e.clientX-rect.left)/rect.width-.5)+'deg')
  clearTimeout(idle)
  idle=setTimeout(reset,850)
 }
 $('.hero').onpointerleave=reset
}
const zooms=all('.zoom')
zooms.forEach((trigger,index)=>trigger.onclick=()=>{
 const group=zooms.filter(z=>!!z.closest('.documents')===!!trigger.closest('.documents'))
 const box=document.createElement('dialog')
 box.setAttribute('aria-label','Illustration agrandie')
 box.innerHTML='<div class="tools"><button class="magnify">Zoom +</button><button autofocus>Fermer ×</button></div><div class="canvas"></div><figcaption></figcaption>'
 document.body.append(box)
 const canvas=$('.canvas',box)
 const show=i=>{
  const img=$('img',group[i].parentElement)
  const copy=img.cloneNode()
  copy.loading='eager'
  canvas.replaceChildren(copy)
  canvas.scrollTo(0,0)
  $('figcaption',box).textContent=img.alt
 }
 let i=group.indexOf(trigger)
 if(group.length>1)for(const d of [1,-1]){
  const b=document.createElement('button')
  b.textContent=d===1?'Suivante':'Précédente'
  b.onclick=()=>show(i=(i+d+group.length)%group.length)
  $('.tools',box).prepend(b)
 }
 show(i)
 box.addEventListener('keydown',e=>{
  if(e.key==='ArrowRight'||e.key==='ArrowLeft')show(i=(i+(e.key==='ArrowRight'?1:-1)+group.length)%group.length)
 })
 $('.magnify',box).onclick=e=>{
 const big=canvas.classList.toggle('big')
 e.currentTarget.textContent=big?'Zoom −':'Zoom +'
 canvas.scrollTo(0,0)
}
 $('[autofocus]',box).onclick=()=>box.close()
 box.onclose=()=>{box.remove();trigger.focus({preventScroll:true})}
 box.showModal()
 const origin=trigger.parentElement.getBoundingClientRect()
 animate(box,[{transform:'translate('+(origin.x+origin.width/2-innerWidth/2)+'px,'+(origin.y+origin.height/2-innerHeight/2)+'px) scale(.5)',opacity:0},{transform:'none',opacity:1}])
})
const form=$('.catalog form')
const key=()=>location.pathname+location.search
if(form){
 const params=new URLSearchParams(location.search)
 let view=params.get('vue')==='sae'?'sae':'ressources'
 const rows=all('.row'), fields=all('input,select',form),tabs=all('.tabs a')
 const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
 let over=false,chosen
 const show=row=>{
  if(!row||row===chosen)return
  chosen=row
  const art=row.dataset.art
  all('.stageboard>div').forEach(el=>el.classList.toggle('on',el.dataset.art===art))
  $('.showcase em').textContent=$('em',row).textContent
  $('.showcase h2').textContent=$('strong',row).textContent
  rows.forEach(el=>el.classList.toggle('current',el===row))
 }
 rows.forEach(row=>{
  listen(row,()=>show(row))
  row.addEventListener('pointerenter',()=>over=true)
  row.addEventListener('pointerleave',()=>over=false)
  row.addEventListener('pointerdown',()=>show(row))
 })
 followIndex=()=>{
  if(over||narrow.matches||document.activeElement?.closest('.row'))return
  const active=rows.filter(row=>!row.hidden&&row.getBoundingClientRect().top<=innerHeight*.45).at(-1)
  show(active||rows.find(row=>!row.hidden))
 }
 fields.forEach(x=>x.value=params.get(x.name)||'')
 const update=(play=true)=>{
  const [query,sem,skill]=fields.map(x=>norm(x.value))
  const before=play?new Map(rows.filter(r=>!r.hidden).map(r=>[r,r.getBoundingClientRect().top])):null
  const kept=[]
  for(const row of rows){
   const links=all('[data-skill]',row)
   links.forEach(a=>a.hidden=!!skill&&a.dataset.skill!==skill)
   const visible=links.filter(a=>!a.hidden)
   row.hidden=row.dataset.view!==view||!!(sem&&row.dataset.sem!==sem)||!!skill&&!visible.length||!norm(row.textContent).includes(query)
   if(row.hidden)continue
   kept.push(row)
   if(links.length){
    const summary=$('summary',row)
    summary.textContent=summary.textContent.split(' (')[0]+' ('+visible.length+')'
    $('details',row).open=!!skill||query.startsWith('ac')
   }
  }
  $('.showcase').hidden=!kept.length
  $('#rom').hidden=view==='sae'||!!skill||!!sem&&sem!=='5'||!norm($('#rom').textContent).includes(query)
  $('[role=status]').textContent=kept.length?kept.length+' résultat'+(kept.length>1?'s':''):'Aucun résultat. Effacez la recherche ou réinitialisez les filtres.'
  if(kept.length)show(kept[0])
  fields.forEach(x=>x.value?params.set(x.name,x.value):params.delete(x.name))
  if(view==='sae')params.set('vue',view)
  else params.delete('vue')
  const hash=play?'':location.hash
  if(location.protocol!=='file:')history.replaceState(history.state,'',location.pathname+(params.size?'?'+params:'')+hash)
  tabs.forEach((a,i)=>{
   const p=new URLSearchParams(params)
   i?p.delete('vue'):p.set('vue','sae')
   a.href='travaux.html'+(p.size?'?'+p:'')
   const navlink=all('nav a')[3+i]
   if((view==='ressources')===!!i){a.setAttribute('aria-current','page');navlink.setAttribute('aria-current','page')}
   else{a.removeAttribute('aria-current');navlink.removeAttribute('aria-current')}
  })
  if(play){
   const after=kept.map(r=>[r,r.getBoundingClientRect().top])
   for(const [el,y] of after){
    const distance=before.has(el)?Math.max(-120,Math.min(120,before.get(el)-y)):20
    animate(el,[{transform:'translateY('+distance+'px)',opacity:before.has(el)?.7:0},{transform:'none',opacity:1}])
   }
   measure()
  }
 }
 tabs.forEach((a,i)=>a.onclick=e=>{
  if(e.metaKey||e.ctrlKey||e.shiftKey)return
  e.preventDefault()
  view=i?'ressources':'sae'
  update()
 })
 form.oninput=()=>update()
 form.onsubmit=e=>e.preventDefault()
 form.onreset=()=>setTimeout(()=>update())
 update(false)
}
const ref=document.referrer?new URL(document.referrer):null
const source=storage.get('from')
const returned=performance.getEntriesByType('navigation')[0]?.type==='back_forward'
if(source&&ref?.origin===location.origin&&ref.pathname===source.path&&source.dest===location.pathname&&source.url.startsWith(location.origin+'/')){
 const text=source.ac?'← Retour à '+source.ac:source.index?'← Retour aux résultats':''
 if(text){
  if(form&&location.hash==='#cyber11'){
   const a=document.createElement('a')
   a.className='back'
   $('#cyber11').append(a)
  }
  for(const a of all('.back')){
   a.href=source.url
   a.textContent=text
   a.onclick=e=>{if(!e.metaKey&&!e.ctrlKey&&history.length>1&&!returned){e.preventDefault();history.back()}}
  }
 }
}
function transition(a){
 if(reduced.matches||!a)return
 const row=a.closest('.row')
 const title=row?$('strong',row):$('strong,h2,h3',a)
 const art=row?$('.stageboard .on svg'):a.closest('.preview')?$('.plate.on svg',a.closest('.preview')):$('svg',a)
 if(title)title.style.viewTransitionName='heading'
 if(art)art.style.viewTransitionName='schematic'
}
function clearNames(){all('[style*="view-transition-name"]').forEach(el=>el.style.removeProperty('view-transition-name'))}
function destination(){
 if(!reduced.matches&&$('.intro')){
  $('h1').style.viewTransitionName='heading'
  const board=$('.visual .board')
  if(board)board.style.viewTransitionName='schematic'
 }
}
destination()
document.addEventListener('click',ev=>{
 const a=ev.target.closest('a')
 if(!a||ev.defaultPrevented||ev.metaKey||ev.ctrlKey||a.classList.contains('report')||a.origin!==location.origin||a.pathname===location.pathname)return
 const ac=a.closest('article')?.closest('section')?.id
 storage.set('from',{path:location.pathname,dest:a.pathname,url:location.href,index:!!form,ac})
 storage.set(key(),{pos:scrollY,link:all('a').indexOf(a),open:all('details').map(d=>d.open)})
 if(a.matches('.project,.next,[data-preview]')){
  clearNames()
  transition(a)
 }
})
addEventListener('pageshow',ev=>{
 if(!ev.persisted&&!returned)return
 const state=storage.get(key())
 if(!state)return
 all('details').forEach((d,i)=>d.open=!!state.open[i])
 const a=all('a')[state.link]
 if(a?.closest('nav')&&getComputedStyle(nav).display==='none')menu.focus({preventScroll:true})
 else a?.focus({preventScroll:true})
 scrollTo(0,state.pos)
 clearNames()
 destination()
 measure()
})
all('img').forEach(img=>{
 const fail=()=>{img.parentElement.classList.add('unavailable');img.nextElementSibling.hidden=true}
 img.addEventListener('error',fail)
 if(img.complete&&!img.naturalWidth)fail()
})
const definition=document.createElement('div')
definition.className='definition'
definition.id='definition'
definition.setAttribute('role','tooltip')
definition.hidden=true
document.body.append(definition)
let owner
function dismiss(){
 owner?.removeAttribute('aria-describedby')
 owner=null
 definition.hidden=true
}
function describe(el){
 if(owner===el)return
 dismiss()
 owner=el
 definition.textContent=el.textContent+' · '+el.dataset.definition
 definition.hidden=false
 el.setAttribute('aria-describedby','definition')
 const r=el.getBoundingClientRect()
 definition.style.left=Math.max(8,Math.min(innerWidth-definition.offsetWidth-18,r.left))+'px'
 definition.style.top=(r.bottom+definition.offsetHeight+18<innerHeight?r.bottom+8:r.top-definition.offsetHeight-8)+'px'
}
for(const term of all('abbr')){
 term.dataset.definition=term.title
 term.ariaLabel=term.textContent+' · '+term.title
 term.removeAttribute('title')
 term.tabIndex=0
 listen(term,()=>describe(term))
 term.onpointerleave=term.onblur=dismiss
 term.onclick=()=>describe(term)
}
document.addEventListener('keydown',e=>{if(e.key==='Escape')dismiss()})
document.addEventListener('click',e=>{if(!e.target.closest('abbr'))dismiss()})
addEventListener('scroll',dismiss,{passive:true})
root.classList.add('ready')
// Le premier rappel de ResizeObserver intervient après le calcul de la mise en page.
// On évite trois lectures synchrones de la géométrie au chargement de l'accueil.
if(page!=='index')document.fonts.ready.then(measure)
new ResizeObserver(measure).observe($('main'))
