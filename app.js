// IBP Type 2 – 12 problems with reliable arrows (viewBox set to card size)
const el = (t,cls)=>{const d=document.createElement(t); if(cls) d.className=cls; return d;}
const mjSpan = (tex)=>{ const s=el('span','mj'); s.textContent = '$'+tex+'$'; return s; }
const byId=id=>document.getElementById(id);

const card=byId('card'), arrows=byId('arrows'), pool=byId('pool');
const sCol=byId('sCol'), uCol=byId('uCol'), vCol=byId('vCol');
const diagRow=byId('diagRow'), resRow=byId('resultRow');
const promptEl=byId('prompt'), finalBox=byId('final'), finalTex=byId('finalTex');
const soundToggle=byId('soundToggle'), pBadge=byId('pBadge');
const prevBtn=byId('prevBtn'), nextBtn=byId('nextBtn'), resetBtn=byId('resetBtn');

let dragging=null;

// Sounds & flashes (same as prior build)
let ac;
function play(freq=660, dur=0.16, type='sine', gain=0.06){
  if(!soundToggle.checked) return;
  try{
    ac = ac || new (window.AudioContext||window.webkitAudioContext)();
    const t0=ac.currentTime;
    const o=ac.createOscillator(), g=ac.createGain();
    o.type=type; o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0+0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0+dur);
    o.connect(g).connect(ac.destination);
    o.start(t0); o.stop(t0+dur+0.03);
  }catch(e){}
}
const correctSfx=()=>play(900,0.18,'sine',0.07);
const wrongSfx=()=>{ play(320,0.1,'sawtooth',0.05); setTimeout(()=>play(220,0.12,'sawtooth',0.05),80); };
function flash(slot, ok=true){
  const cls = ok ? 'flash-ok' : 'flash-bad';
  slot.classList.add(cls);
  setTimeout(()=>slot.classList.remove(cls), 280);
}

// Problem bank
const BANK=[
  [1,1,'cos'],[1,2,'cos'],[1,3,'cos'],[2,1,'cos'],[2,2,'cos'],[3,1,'cos'],
  [1,1,'sin'],[1,2,'sin'],[2,1,'sin'],[2,3,'sin'],[3,2,'sin'],[3,3,'sin']
];
let idx=0, P=null;

function makeProblem(a,b,trig){
  const Itex = `\\int e^{${a}x}\\,${trig}(${b}x)\\,dx`;
  const u0=`e^{${a}x}`, u1=`${a}e^{${a}x}`, u2=`${a*a}e^{${a}x}`;
  let dv0,v1,v2,finalClosed;
  if(trig==='cos'){
    dv0=`\\cos(${b}x)`; v1=`\\tfrac{1}{${b}}\\sin(${b}x)`; v2=`-\\tfrac{1}{${b*b}}\\cos(${b}x)`;
    finalClosed = `I=\\dfrac{e^{${a}x}\\big(${a}\\cos(${b}x)+${b}\\sin(${b}x)\\big)}{${a*a}+${b*b}}+C`;
  }else{
    dv0=`\\sin(${b}x)`; v1=`-\\tfrac{1}{${b}}\\cos(${b}x)`; v2=`-\\tfrac{1}{${b*b}}\\sin(${b}x)`;
    finalClosed = `I=\\dfrac{e^{${a}x}\\big(${a}\\sin(${b}x)-${b}\\cos(${b}x)\\big)}{${a*a}+${b*b}}+C`;
  }
  const coeff=`-\\tfrac{${a*a}}{${b*b}}`;
  return {a,b,trig,Itex,finalClosed, signs:['+','−','+'], U:[u0,u1,u2], dv:[dv0,v1,v2],
          diagTex:[`+\\,(${u0})\\,(${v1})`,`-\\,(${u1})\\,(${v2})`,`${coeff}\\,I`] };
}

function loadProblem(i){
  const [a,b,trig]=BANK[i];
  P = makeProblem(a,b,trig);
  pBadge.textContent = `Problem ${i+1} / ${BANK.length}`;
  build();
}

function build(){
  pool.innerHTML=''; sCol.innerHTML=''; uCol.innerHTML=''; vCol.innerHTML=''; diagRow.innerHTML=''; resRow.innerHTML='';
  promptEl.textContent='$'+P.Itex+'$'; finalBox.style.display='none';

  for(let i=0;i<3;i++){
    const s=el('div','slot'); s.dataset.expect=`s:${i}`; s.ondragover=onDragOver; s.ondrop=onDrop; sCol.appendChild(s);
    const u=el('div','slot'); u.dataset.expect=`u:${i}`; u.ondragover=onDragOver; u.ondrop=onDrop; uCol.appendChild(u);
    const v=el('div','slot'); v.dataset.expect=`v:${i}`; v.ondragover=onDragOver; v.ondrop=onDrop; vCol.appendChild(v);
  }
  // Pool chips
  P.dv.forEach((tex,i)=>{
    const c=el('div','chip'); c.dataset.key=`v:${i}`; c.dataset.tex=tex; c.draggable=true;
    c.appendChild(mjSpan(tex)); c.ondragstart=onDragStart; pool.appendChild(c);
  });
  P.signs.forEach((sg,i)=>{
    const c=el('div','chip'); c.dataset.key=`s:${i}`; c.dataset.sign=(sg==='−')?'-':'+'; c.draggable=true;
    c.appendChild(mjSpan(sg==='−'?'−':'+')); c.ondragstart=onDragStart; pool.appendChild(c);
  });
  P.U.forEach((tex,i)=>{
    const c=el('div','chip'); c.dataset.key=`u:${i}`; c.dataset.tex=tex; c.draggable=true;
    c.appendChild(mjSpan(tex)); c.ondragstart=onDragStart; pool.appendChild(c);
  });
  P.diagTex.forEach((tex,i)=>{
    const c=el('div','chip'); c.dataset.key=`d:${i}`; c.dataset.tex=tex; c.classList.add(i<2?'green':'red'); c.draggable=true;
    c.appendChild(mjSpan(tex)); c.ondragstart=onDragStart; diagRow.appendChild(c);
    const r=el('div','slot'); r.dataset.expect=`d:${i}`; r.ondragover=onDragOver; r.ondrop=onDrop; resRow.appendChild(r);
  });

  // Typeset, then draw arrows so positions are final
  renderMath().then(()=>{
    drawArrows();
    // Also redraw after a small delay to cover late layout shifts
    setTimeout(drawArrows, 50);
    setTimeout(drawArrows, 250);
  });

  window.addEventListener('resize', ()=>drawArrows(), {passive:true});
}

function onDragStart(e){ dragging=e.currentTarget; }
function onDragOver(e){ e.preventDefault(); }
function onDrop(e){
  e.preventDefault(); if(!dragging) return;
  const target=e.currentTarget; if(target.firstChild) return;
  const need=target.dataset.expect; const [kind,iStr]=need.split(':');
  const got=dragging.dataset.key;
  let ok=false;
  if(kind==='s'||kind==='u'||kind==='d'){
    ok=(need===got);
  }else if(kind==='v'){
    const j=parseInt(iStr,10);
    const expected=P.dv[j];
    const chipTex=dragging.dataset.tex || dragging.textContent;
    const norm=s=>(s||'').toString().replace(/\\s+/g,'').replace(/−/g,'-');
    ok = norm(chipTex)===norm(expected) || (need===got);
  }
  if(ok){
    target.appendChild(dragging); dragging.classList.add('locked'); dragging.draggable=false;
    flash(target,true); correctSfx();
    renderMath(); maybeShowFinal(); drawArrows();
  }else{
    flash(target,false); wrongSfx();
  }
}

function maybeShowFinal(){
  const filled=[...resRow.children].every(s=>s.firstChild);
  if(filled){
    finalTex.textContent='$'+P.finalClosed+'$'; finalBox.style.display='block';
    renderMath();
  }
}

// Draw arrows with SVG using pixel coordinates by setting viewBox to card size
function drawArrows(){
  const R=card.getBoundingClientRect();
  arrows.setAttribute('viewBox', `0 0 ${R.width} ${R.height}`);
  arrows.innerHTML='';
  const defs=document.createElementNS('http://www.w3.org/2000/svg','defs');
  const mk=document.createElementNS('http://www.w3.org/2000/svg','marker');
  mk.setAttribute('id','arrowHead'); mk.setAttribute('markerWidth','10'); mk.setAttribute('markerHeight','8');
  mk.setAttribute('refX','0'); mk.setAttribute('refY','4'); mk.setAttribute('orient','auto');
  const tri=document.createElementNS('http://www.w3.org/2000/svg','path');
  tri.setAttribute('d','M0,0 L0,8 L10,4 z'); tri.setAttribute('fill','currentColor');
  mk.appendChild(tri); defs.appendChild(mk); arrows.appendChild(defs);

  const u0=document.querySelector('#uCol .slot:nth-child(1)').getBoundingClientRect();
  const u1=document.querySelector('#uCol .slot:nth-child(2)').getBoundingClientRect();
  const u2=document.querySelector('#uCol .slot:nth-child(3)').getBoundingClientRect();
  const v1=document.querySelector('#vCol .slot:nth-child(2)').getBoundingClientRect();
  const v2=document.querySelector('#vCol .slot:nth-child(3)').getBoundingClientRect();

  function curve(x1,y1,x2,y2,cls){
    const p=document.createElementNS('http://www.w3.org/2000/svg','path');
    const mx=(x1+x2)/2;
    p.setAttribute('d',`M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`);
    p.setAttribute('class',cls);
    p.setAttribute('marker-end','url(#arrowHead)');
    arrows.appendChild(p);
  }
  function line(x1,y1,x2,y2,cls){
    const p=document.createElementNS('http://www.w3.org/2000/svg','path');
    p.setAttribute('d',`M ${x1} ${y1} L ${x2} ${y2}`);
    p.setAttribute('class',cls);
    p.setAttribute('marker-end','url(#arrowHead)');
    arrows.appendChild(p);
  }
  const ox=R.left, oy=R.top;
  curve(u0.right-ox, u0.top+u0.height/2-oy, v1.left-ox, v1.top+v1.height/2-oy, 'lpath');
  curve(u1.right-ox, u1.top+u1.height/2-oy, v2.left-ox, v2.top+v2.height/2-oy, 'lpath');
  line (u2.right-ox, u2.top+u2.height/2-oy, v2.left-ox, v2.top+v2.height/2-oy, 'rpath');
}

function renderMath(){ return (window.MathJax? MathJax.typesetPromise(): Promise.resolve()); }

// Nav
prevBtn.onclick=()=>{ idx=(idx-1+BANK.length)%BANK.length; loadProblem(idx); };
nextBtn.onclick=()=>{ idx=(idx+1)%BANK.length; loadProblem(idx); };
resetBtn.onclick=()=>{ loadProblem(idx); };

// Boot
loadProblem(idx);
