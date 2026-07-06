/* interart-360 — GRAPH LOGIC (depends on globals from data.js) */
/* Swallow a benign internal error thrown by the 3d-force-graph bundle during pointer
   handling (harmless — our own capture-phase handler does the click centering). */
window.addEventListener('error',function(e){
  if(e.filename && e.filename.indexOf('3d-force-graph')>-1){ e.preventDefault(); return true; }
},true);
/* =====================  FLATTEN TREE → nodes + links  ===================== */
let NODES=[], LINKS=[], byId={};
let uid=0;
function walk(n,parent,type,depth){
  if(n.skip) return;
  const t = n.root?"root": (n.type? n.type : (n.era?"era":type));
  const id = "n"+(uid++);
  const node={
    id, name:n.name, sub:n.sub||"", depth,
    kind: n.root?"root": n.era?"era": n.branch?"branch": (n.children? ((n.meta&&n.meta.d)?"artist":(depth===2?"form":"movement")) : "leaf"),
    type:t, meta:n.meta||null, img:n.img||null, era:n.era||null,
    v:n.v||(n.root?60:(n.era||n.branch)?26:depth===2?14:depth===3?7:5),
    parent: parent?parent.id:null, childIds:[], collapsed:true
  };
  byId[id]=node; NODES.push(node);
  if(parent){ LINKS.push({source:parent.id,target:id}); parent.childIds.push(id); }
  (n.children||[]).forEach(c=>walk(c,node,t,depth+1));
  return node;
}
const ROOT=walk(DATA,null,null,0);
ROOT.collapsed=false; // ART expanded → eras visible
ROOT.fx=ROOT.fy=ROOT.fz=0; // pin ART at the centre so it stays the fixed heart of the map

/* ===== cross-influence links resolved from names (see INFLUENCE_PAIRS in data.js) ===== */
const nameToId={}; NODES.forEach(n=>{ if(nameToId[n.name]===undefined) nameToId[n.name]=n.id; });
const INFLUENCE=[], infOut={}, infIn={};
(typeof INFLUENCE_PAIRS!=='undefined'?INFLUENCE_PAIRS:[]).forEach(p=>{
  const a=nameToId[p.from], b=nameToId[p.to];
  if(a===undefined||b===undefined) return;
  INFLUENCE.push({a,b,note:p.note});
  (infOut[a]=infOut[a]||[]).push({name:p.to,note:p.note});
  (infIn[b]=infIn[b]||[]).push({name:p.from,note:p.note});
});
/* deepest currently-visible node on a node's ancestor chain (itself if visible) */
function nearestVisible(n){ let c=n; while(c && !visible(c)) c=byId[c.parent]; return c; }

/* visibility: node visible if parent expanded and parent visible */
function visible(node){
  if(!node.parent) return true;
  const p=byId[node.parent];
  return !p.collapsed && visible(p);
}
function currentData(){
  const ns=NODES.filter(visible);
  const ok=new Set(ns.map(n=>n.id));
  const ls=LINKS.filter(l=>{
    const s=typeof l.source==='object'?l.source.id:l.source;
    const t=typeof l.target==='object'?l.target.id:l.target;
    return ok.has(s)&&ok.has(t);
  });
  // append cross-influence edges, collapsed onto whatever is currently visible
  const seen=new Set();
  INFLUENCE.forEach(p=>{
    const va=nearestVisible(byId[p.a]), vb=nearestVisible(byId[p.b]);
    if(!va||!vb||va.id===vb.id) return;
    const k=va.id+'>'+vb.id; if(seen.has(k)) return; seen.add(k);
    ls.push({source:va.id,target:vb.id,influence:true,note:p.note});
  });
  return {nodes:ns,links:ls};
}

const hiddenTypes=new Set(), _legendChips=[];
function refreshLegendChips(){ _legendChips.forEach(c=>c.el.classList.toggle('off',!c.isOn())); }
function applyTypeVisibility(){   // re-apply the visibility fns so existing objects update in place
  Graph.nodeVisibility(Graph.nodeVisibility()); Graph.linkVisibility(Graph.linkVisibility()); }
function mkToggle(el, html, isOn, onToggle){
  const s=document.createElement('span'); s.className='lg tgl'+(isOn()?'':' off'); s.innerHTML=html;
  s.title='Click to show / hide';
  s.onclick=()=>{ onToggle(); s.classList.toggle('off', !isOn()); _syncLegendMaster(); };
  el.appendChild(s); _legendChips.push({el:s,isOn,toggle:onToggle}); return s;
}
/* master tick box: one click selects / unselects every art form; shows a dash when mixed */
function _syncLegendMaster(){ const cb=document.getElementById('legend-all'); if(!cb) return;
  const on=_legendChips.filter(c=>c.isOn()).length;
  cb.checked = on===_legendChips.length; cb.indeterminate = on>0 && on<_legendChips.length; }
/* =====================  BUILD 3D GRAPH  ===================== */
const elGraph=document.getElementById('graph');
let Graph, _dl=null, _deg={}, hoverNode=null;
let showAll=true;    // "Show all" mode (default): every bubble stays visible; clicking only glides the camera
function boot(){
  if(typeof ForceGraph3D==='undefined'){ setTimeout(boot,120); return; }
  document.getElementById('loading').classList.add('done');
  if(showAll) setEverything(true);   // default: reveal all bubbles from the start
  Graph = ForceGraph3D({controlType:'orbit'})(elGraph)
   .enableNodeDrag(false)          // don't let clicks grab & drag bubbles (they'd stick to the cursor)
   .backgroundColor('#05070e')
   .nodeRelSize(4)
   .nodeVal(n=> n.v)
   .nodeColor(n=> (TYPES[n.type]||TYPES.root).c)
   .nodeOpacity(1)
   .nodeResolution(24)
   .nodeLabel(n=> n.name)                              // hover shows the NAME (dates live only in the panel)
   .linkColor(l=>{ if(l.influence) return '#ffe08a'; const t=(typeof l.target==='object'?l.target:byId[l.target]); return (TYPES[t.type]||TYPES.root).c; })
   .linkOpacity(0.34)
   .linkWidth(l=> l.influence?1.4:0.7)
   .linkCurvature(l=> l.influence?0.3:0)
   .linkDirectionalArrowLength(l=> l.influence?4.6:3.2)
   .linkDirectionalArrowRelPos(1)
   .linkDirectionalParticles(l=> l.influence?4:2)
   .linkDirectionalParticleSpeed(l=> l.influence?0.011:0.006)
   .linkDirectionalParticleWidth(l=> l.influence?1.9:1.3)
   .linkDirectionalParticleColor(l=> l.influence?'#fff2c8':'#cfe0ff')
   .onNodeHover(n=>{ hoverNode=n; elGraph.style.cursor = n?'pointer':'grab'; if(n) showPanel(n); })
   .nodeVisibility(n=> !hiddenTypes.has(n.type))
   .linkVisibility(l=>{ const a=typeof l.source==='object'?l.source:byId[l.source], b=typeof l.target==='object'?l.target:byId[l.target];
     return !(a&&hiddenTypes.has(a.type)) && !(b&&hiddenTypes.has(b.type)); })
   .onBackgroundClick(()=>{ })
   .graphData(currentData());

  // spread things out — but keep ART's ring of eras/branches close enough to see & click when zoomed in.
  // distanceMax caps long-range repulsion so big subtrees don't fling the eras far from the centre.
  Graph.d3Force('charge').strength(-85).distanceMax(650);
  Graph.d3Force('link')
    .distance(l=>{ const t=(typeof l.target==='object'?l.target:byId[l.target]);
      return (t.kind==='era'||t.kind==='branch')?60 : t.kind==='form'?46 : t.kind==='movement'?30 : 20; })
    .strength((l,i,links)=>{
      if(l.influence) return 0;                        // influence arcs are visual only — no pull
      if(links!==_dl){ _dl=links; _deg={};             // replicate d3's default 1/min(deg) over structural links
        links.forEach(k=>{ if(k.influence) return;
          const s=k.source.id||k.source, t=k.target.id||k.target;
          _deg[s]=(_deg[s]||0)+1; _deg[t]=(_deg[t]||0)+1; }); }
      const s=l.source.id||l.source, t=l.target.id||l.target;
      return 1/Math.min(_deg[s]||1,_deg[t]||1);
    });
  // open centred on the ART bubble (pinned at origin) + its ring of eras/branches
  Graph.cameraPosition({x:0,y:0,z: showAll?300:260});
  buildLegend(); updateCrumbs(ROOT); updateHud(); syncLabels();
}

function refresh(){ Graph.graphData(currentData()); updateHud(); syncLabels(); }

/* ===== ALWAYS-ON LABELS as HTML overlays projected onto each bubble ===== */
const labelLayer=document.createElement('div');
labelLayer.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:5;overflow:hidden';
document.body.appendChild(labelLayer);
const labelEls={};
function syncLabels(){
  const ok=new Set(currentData().nodes.map(n=>n.id));
  Object.keys(labelEls).forEach(id=>{ if(!ok.has(id)){ labelEls[id].remove(); delete labelEls[id]; }});
  ok.forEach(id=>{
    if(labelEls[id]) return;
    const n=byId[id], col=(TYPES[n.type]||TYPES.root).c;
    const fs = n.kind==='root'?15:(n.kind==='era'||n.kind==='branch')?13:n.kind==='form'?12:n.kind==='movement'?11:10;
    const el=document.createElement('div');
    el.textContent=n.name;
    el.style.cssText=`position:absolute;left:0;top:0;opacity:0;transform:translate(-9999px,-9999px);`+
      `font:600 ${fs}px 'Space Grotesk',system-ui,sans-serif;letter-spacing:.01em;color:#eaf0ff;white-space:nowrap;padding:2px 7px;`+
      `border-radius:6px;background:rgba(6,9,18,.62);border:1px solid ${col}55;box-shadow:0 0 0 1px rgba(0,0,0,.25),0 4px 12px rgba(0,0,0,.35);`+
      `backdrop-filter:blur(3px);text-shadow:0 1px 3px #000;will-change:transform`;
    labelLayer.appendChild(el); labelEls[id]=el;
  });
}
function tickLabels(){
  requestAnimationFrame(tickLabels);
  if(!Graph||!Graph.graph2ScreenCoords) return;
  const W2=elGraph.clientWidth, H2=elGraph.clientHeight;
  const SMALL = window.innerWidth<640;
  const MAX = SMALL?14:56;              // cap on-screen labels to reduce overlap/clutter
  let cam; try{ cam=Graph.cameraPosition(); }catch(e){ cam=null; }
  const cand=[];
  for(const id in labelEls){
    const n=byId[id], el=labelEls[id];
    if(n.x==null){ el.style.opacity=0; continue; }
    if(hiddenTypes.has(n.type)){ el.style.opacity=0; continue; }
    let c; try{ c=Graph.graph2ScreenCoords(n.x,n.y,n.z); }catch(e){ el.style.opacity=0; continue; }
    if(!c||isNaN(c.x)||c.x<-60||c.y<-30||c.x>W2+60||c.y>H2+30){ el.style.opacity=0; continue; }
    // distance to camera → favour nearer bubbles so labels of things far behind drop out (less overlap on spin)
    const cd = cam? Math.hypot(n.x-cam.x,n.y-cam.y,n.z-cam.z) : 0;
    cand.push({n,el,c, pri: n.v*8 - cd});   // near + big first
  }
  cand.sort((a,b)=>b.pri-a.pri);
  // skip labels that would sit on top of an already-placed one — pills never stack
  const placed=[]; let shown=0;
  cand.forEach(o=>{
    if(shown>=MAX || placed.some(q=>Math.abs(q.x-o.c.x)<74 && Math.abs(q.y-o.c.y)<17)){ o.el.style.opacity=0; return; }
    placed.push(o.c); shown++;
    o.el.style.opacity=0.96;
    o.el.style.transform=`translate(-50%,-150%) translate(${o.c.x}px,${o.c.y}px)`;
  });
}
requestAnimationFrame(tickLabels);

/* start the graph now that the label overlay system is defined */
boot();

/* Reliable single-click / single-tap centering.
   The library's built-in node-click is flaky here (throws while raycasting the dynamic
   influence links, swallowing the first click), so we detect the click ourselves:
   a pointer-up close to where it went down, on the last-hovered node. */
let _downXY=null;
elGraph.addEventListener('pointerdown',e=>{ _downXY=[e.clientX,e.clientY]; },true);
elGraph.addEventListener('pointerup',e=>{
  if(!_downXY) return;
  const moved=Math.hypot(e.clientX-_downXY[0], e.clientY-_downXY[1]); _downXY=null;
  if(moved<6 && hoverNode) onClick(hoverNode);   // a click/tap (not an orbit-drag) → center it
},true);

function onClick(n){
  showPanel(n);
  updateCrumbs(n);
  if(!showAll && n.childIds.length){
    n.collapsed=!n.collapsed;
    if(n.collapsed){ collapseDesc(n); }
    else {
      // seed children right next to the parent so they emerge around it (never behind camera / at origin)
      n.childIds.forEach(id=>{const c=byId[id];
        c.x=(n.x||0)+(Math.random()-.5)*24; c.y=(n.y||0)+(Math.random()-.5)*24; c.z=(n.z||0)+(Math.random()-.5)*24; c.vx=c.vy=c.vz=0;});
    }
    refresh();
    updateCrumbs(n);
    if(Graph.d3ReheatSimulation) Graph.d3ReheatSimulation();
  }
  focusOn(n);
}
/* focus the camera on a bubble.
   - show-all mode: fly IN to the node (it's already on the settled map)
   - explore mode: frame the node together with its freshly-shown children */
function focusOn(n){
  if(showAll){ focusNode(n); return; }
  const set=new Set([n.id]); n.childIds.forEach(id=>set.add(id));
  if(n.parent) set.add(n.parent);
  const delay = (n.childIds.length && !n.collapsed)?650:280;
  setTimeout(()=>{ try{ Graph.zoomToFit(950,70,nd=> set.has(nd.id)); }catch(e){} }, delay);
}
/* glide the camera to sit a short, size-scaled distance in front of the node, looking at it */
function focusNode(n){
  if(n.x==null) return;
  const dist = 70 + (n.v||5)*2.2;                 // small bubbles → close; big hubs → a bit further
  const r = Math.hypot(n.x||0,n.y||0,n.z||0);
  const pos = r<1 ? {x:n.x||0,y:n.y||0,z:(n.z||0)+dist}
                  : (k=>({x:n.x*k,y:n.y*k,z:n.z*k}))(1+dist/r);
  try{ Graph.cameraPosition(pos, {x:n.x,y:n.y,z:n.z}, 900); }catch(e){}
}
function collapseDesc(n){ n.childIds.forEach(id=>{const c=byId[id];c.collapsed=true;collapseDesc(c);}); }
/* nearest ancestor (or self) of a given kind — used to inherit typology onto artists */
function ancestorKind(n,kind){ let c=n; while(c){ if(c.kind===kind) return c; c=c.parent?byId[c.parent]:null; } return null; }
/* a genre-appropriate music venue (hall of fame / museum) for a musician with no dedicated site */
function musicVenue(n){
  if(typeof MUSIC_HALL==='undefined') return null;
  const mv=ancestorKind(n,'movement');
  const t=((n.meta&&n.meta.s?n.meta.s:'')+' '+(mv?mv.name:'')+' '+(mv&&mv.parent&&byId[mv.parent]?byId[mv.parent].name:'')).toLowerCase();
  for(const [k,v] of MUSIC_HALL){ if(t.indexOf(k)>-1) return v; }
  if(/opera|baroque|classical|romantic|renaissance|medieval|serial|minimalis|holy minimal|impressionis|nationalis|bel canto|polyphony|symphon/.test(t))
    return (typeof MUSIC_CLASSICAL!=='undefined')?MUSIC_CLASSICAL:null;
  return {name:"Rock & Roll Hall of Fame",loc:"Cleveland",url:"https://www.rockhall.com"};
}

/* =====================  DETAIL PANEL  ===================== */
const panel=document.getElementById('panel'), pph=document.getElementById('pph'), pbd=document.getElementById('pbd');
document.getElementById('pclose').onclick=()=>panel.classList.remove('open');
function showPanel(n){
  const col=(TYPES[n.type]||TYPES.root).c;
  pph.style.display='none';   // photos removed for now
  const kindLabel =
    n.type==='exhib'? (n.kind==='form'?'Art-world category':'Exhibition · Art world') :
    n.type==='world'? (n.kind==='form'?'Region / culture':(n.kind==='movement'?'School / Period':'Work / Artist')) :
    n.kind==='era'?'Era': n.kind==='form'?'Art form': n.kind==='movement'?'Movement / School':
    n.kind==='root'?'The whole of art':'Artist / Work';

  // assemble info: inherit typology from ancestor FORM → MOVEMENT, then the node's own facts win.
  // this gives every artist the full axes (type/movement/courant/style/genre/technique/senses/emotions/intellect).
  const formAnc=ancestorKind(n,'form'), movAnc=ancestorKind(n,'movement');
  let info={};
  if(formAnc && FORM_INFO[formAnc.type]){
    const f=Object.assign({},FORM_INFO[formAnc.type]);
    if(formAnc!==n) delete f.hist;              // don't slap the form's generic history onto every sub-node
    info=Object.assign(info,f);
  }
  if(movAnc){
    if(movAnc!==n) info.movement=movAnc.name;   // show which movement/school an artist belongs to
    if(MOVEMENT_INFO[movAnc.name]) info=Object.assign(info, MOVEMENT_INFO[movAnc.name]);
  }
  if(n.kind==='era' && ERA_INFO[n.era]) info=Object.assign(info, ERA_INFO[n.era]);
  const own=Object.assign({}, n.meta||{});
  if(own.s && !own.style) own.style=own.s;
  if(own.t && !own.technique) own.technique=own.t;
  info=Object.assign(info, own);               // the node's own dates/style/technique/works/note override

  // guarantee every typology axis is present (never blank)
  const _fi=(formAnc && FORM_INFO[formAnc.type])||{};
  const _def={
    type:_fi.type||(n.kind==='root'?'The whole of art':n.kind==='era'?'Historical era across all art':n.kind==='branch'?'World art traditions':'Work of art'),
    movement:info.movement||(movAnc?movAnc.name:'')||_fi.movement||(n.kind==='form'?'(an art form)':'Across movements & schools'),
    courant:_fi.courant||'Across periods & cultures',
    style:info.style||_fi.style||'Various styles',
    genre:_fi.genre||'Various genres',
    technique:info.technique||_fi.technique||'Mixed media & methods',
    senses:_fi.senses||'Sight (and the wider senses)',
    emotions:_fi.emotions||'The full range of human feeling',
    intellect:_fi.intellect||'Form, meaning, culture & ideas'
  };
  ['type','movement','courant','style','genre','technique','senses','emotions','intellect'].forEach(k=>{ if(!info[k]) info[k]=_def[k]; });

  let h=`<span class="tag" style="background:${col}">${(TYPES[n.type]||TYPES.root).label} · ${kindLabel}</span>`;
  h+=`<h2>${n.name}</h2>`;
  if(n.sub) h+=`<div class="years">${n.sub}</div>`;
  if(info.d) h+=`<div class="years">${info.d}${info.n?` · ${info.n}`:''}</div>`;

  const order=[['type','Type'],['movement','Movement'],['courant','Courant'],['style','Style'],
    ['genre','Genre'],['technique','Technique'],['senses','Senses'],['emotions','Emotions'],
    ['intellect','Intellect'],['w','Key works'],['loc','Location'],['when','When'],['url','Website']];
  let rows='';
  order.forEach(([k,l])=>{
    if(!info[k]) return;
    if(k==='url'){
      const u=info[k], txt=u.replace(/^https?:\/\//,'').replace(/\/$/,'');
      rows+=row(l,`<a href="${u}" target="_blank" rel="noopener noreferrer">${txt}</a>`);
    } else rows+=row(l,info[k]);
  });
  // cross-influence (this node is a specific endpoint)
  (infOut[n.id]||[]).forEach(x=> rows+=row('Influenced', `<b style="color:#ffe08a">${x.name}</b> — ${x.note}`));
  (infIn[n.id] ||[]).forEach(x=> rows+=row('Influenced by', `<b style="color:#ffe08a">${x.name}</b> — ${x.note}`));
  if(rows) h+=`<div class="rows">${rows}</div>`;

  if(info.hist) h+=`<div class="note" style="font-style:normal;color:#dbe4ff">${info.hist}</div>`;
  if(info.note) h+=`<div class="note">${info.note}</div>`;
  // ===== EXHIBITION section: where to see the work (artists) + art-world events/venues (eras) =====
  const venue=v=>{
    const site=v.url?`<a href="${v.url}" target="_blank" rel="noopener noreferrer">${v.url.replace(/^https?:\/\//,'').replace(/\/$/,'')}</a>`:'';
    const line=[v.loc,v.when].filter(Boolean).join(' · ');
    return `<div style="padding:6px 0;border-top:1px solid var(--line)"><b style="color:#e9c46a">${v.name}</b>`+
      (line?`<div style="font-size:12px;color:#cdd8f5;line-height:1.5">${line}</div>`:'')+
      (v.note?`<div style="font-size:12px;color:#aeb9dd;line-height:1.5">${v.note}</div>`:'')+
      (site?`<div style="font-size:12px;line-height:1.5">${site}</div>`:'')+`</div>`;
  };
  // Exhibition section.
  const groups=[];
  const artExh=(typeof ARTIST_EXH!=='undefined')?ARTIST_EXH[n.name]:null;
  const isArtist=(n.kind==='artist'||n.kind==='leaf');
  if(isArtist && n.type==='music'){
    // MUSICIANS: composer/artist heritage sites + genre halls of fame — not art museums.
    const spec=(typeof MUSIC_EXH!=='undefined')?MUSIC_EXH[n.name]:null;
    if(spec&&spec.length) groups.push(['Museum & heritage', spec]);
    const hall=musicVenue(n);
    if(hall && !(spec&&spec.some(v=>v.name===hall.name))) groups.push([spec?'Genre museum / hall of fame':'Where to hear & visit', [hall]]);
    if(!groups.length) groups.push(['Where to hear', [{name:"Concert halls, festivals & recordings",loc:"worldwide",url:""}]]);
  } else if(isArtist){
    // ARTISTS: only artist-linked / small (dedicated) museums — never big fairs or the generic list.
    if(artExh&&artExh.length){ groups.push(['Where the work can be seen', artExh]); }
    else {
      let v=null; const nat=n.meta&&n.meta.n;   // fall back to the artist's own national museum (linked by nationality)
      if(nat && typeof NATION_MUSEUM!=='undefined'){ for(const key in NATION_MUSEUM){ if(nat.indexOf(key)>-1){ v=NATION_MUSEUM[key]; break; } } }
      groups.push([v?'Chiefly held at the national collection':'Where the work can be seen',
        v?[v]:[{name:"Public & private collections",loc:"worldwide",url:""}]]);
    }
  } else {
    // eras / forms / movements / branches / root: art-world events & venues as before
    const EG=[['museums','Great museums'],['fairs','Major art fairs'],['biennials','Biennials & documenta'],['auctions','Auction houses']];
    EG.forEach(([k,t])=>{ if(Array.isArray(info[k])&&info[k].length) groups.push([t,info[k]]); });
    if(!groups.length){
      const eraAnc=ancestorKind(n,'era');
      if(eraAnc&&eraAnc.meta) EG.forEach(([k,t])=>{ if(Array.isArray(eraAnc.meta[k])&&eraAnc.meta[k].length) groups.push([t==='Great museums'?'Great museums of the era':t, eraAnc.meta[k]]); });
      if(!groups.length && typeof WORLD_COLLECTIONS!=='undefined') groups.push(['Major collections where such art can be seen', WORLD_COLLECTIONS]);
    }
  }
  h+=`<div style="margin-top:14px;padding-top:8px;border-top:1px solid var(--gold);font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:var(--gold)">◆ Exhibition</div>`;
  groups.forEach(([title,items])=>{
    h+=`<div style="margin-top:8px;font-size:11px;color:var(--muted)">${title}:</div>`;
    h+=items.map(venue).join('');
  });
  pbd.innerHTML=h; panel.classList.add('open');
}
function row(l,v){return `<div class="row"><div class="lab">${l}</div><div class="val">${v}</div></div>`;}

/* =====================  BREADCRUMBS  ===================== */
/* navigate to a node (shared by the trail crumbs and the child "descend" chips) */
function goTo(p){
  if(!showAll){ // explore mode: expand path to p, collapse siblings deeper
    let x=p; const keep=new Set(); while(x){keep.add(x.id);x=x.parent?byId[x.parent]:null;}
    NODES.forEach(nd=>{ nd.collapsed = !keep.has(nd.id) ? true : false; });
    p.collapsed=false;
    p.childIds.forEach(id=>{const c=byId[id]; if(c.x===undefined){c.x=(p.x||0)+(Math.random()-.5)*24;c.y=(p.y||0)+(Math.random()-.5)*24;c.z=(p.z||0)+(Math.random()-.5)*24;}});
    refresh();
    if(Graph.d3ReheatSimulation) Graph.d3ReheatSimulation();
  }
  updateCrumbs(p); showPanel(p);
  focusOn(p);   // show-all mode: just glide the camera, layout untouched
}
function updateCrumbs(n){
  const path=[]; let c=n; while(c){path.unshift(c);c=c.parent?byId[c.parent]:null;}
  const el=document.getElementById('crumbs'); el.innerHTML='';
  path.forEach((p,i)=>{
    const s=document.createElement('span');
    s.className='crumb'+(i===path.length-1?' active':'');
    s.textContent = i===0?'◎ ART':p.name;
    s.onclick=()=>goTo(p);
    el.appendChild(s);
  });
  // the level BELOW the current node — click a child to descend into it
  if(n.childIds && n.childIds.length){
    const sep=document.createElement('span'); sep.className='crumb-sep'; sep.textContent='▸';
    el.appendChild(sep);
    n.childIds.forEach(id=>{
      const cn=byId[id];
      const s=document.createElement('span');
      s.className='crumb child';
      s.style.borderColor=(TYPES[cn.type]||TYPES.root).c;
      s.textContent=cn.name;
      s.onclick=()=>goTo(cn);
      el.appendChild(s);
    });
  }
}

/* =====================  LEGEND / HUD  ===================== */
function buildLegend(){
  const el=document.getElementById('legend');
  el.innerHTML='<b>ART FORMS · click to hide / show</b>';
  el.insertAdjacentHTML('afterbegin',
    '<label class="lg" style="width:100%;cursor:pointer;user-select:none;margin-bottom:2px;color:#eaf0ff">'+
    '<input type="checkbox" id="legend-all" checked style="accent-color:#ffe08a;margin:0 7px 0 0;cursor:pointer;vertical-align:-2px">select / unselect all</label>');
  document.getElementById('legend-all').onchange=e=>{ const on=e.target.checked;
    _legendChips.forEach(c=>{ if(c.toggle && c.isOn()!==on) c.toggle(); });
    refreshLegendChips(); _syncLegendMaster(); };
  ['arch','sculp','paint','music','lit','live','cine','media','comic','design','world'].forEach(k=>{
    mkToggle(el, `<span class="sw" style="background:${TYPES[k].c}"></span>${TYPES[k].label}`,
      ()=>!hiddenTypes.has(k),
      ()=>{ hiddenTypes.has(k)?hiddenTypes.delete(k):hiddenTypes.add(k); applyTypeVisibility(); });
  });
  el.insertAdjacentHTML('beforeend',
    `<span class="lg" style="width:100%;margin-top:3px;color:#ffe08a"><span class="sw" style="background:#ffe08a"></span>Gold arc = cross-influence</span>`);
}
function countLeaves(){return NODES.filter(n=>!n.childIds.length).length;}
function updateHud(){
  const vis=currentData().nodes.length;
  const eras=DATA.children.filter(c=>c.era).length;
  document.getElementById('hud').innerHTML=
    `${eras} eras · ${NODES.length} bubbles · ${countLeaves()} artists/works<br/>${vis} shown · drag to orbit · scroll to zoom`;
}

/* =====================  SEARCH  ===================== */
const q=document.getElementById('q');
q.addEventListener('keydown',e=>{
  if(e.key!=='Enter') return;
  const term=q.value.trim().toLowerCase(); if(!term) return;
  const hit=NODES.find(n=>n.name.toLowerCase().includes(term));
  if(!hit) return;
  // expand ancestors (no-op in show-all mode — everything is already open)
  if(!showAll){
    let x=hit; const chain=[]; while(x){chain.unshift(x);x=x.parent?byId[x.parent]:null;}
    chain.forEach(c=>{ if(c.childIds.length) c.collapsed=false; });
    refresh();
    if(Graph.d3ReheatSimulation) Graph.d3ReheatSimulation();
  }
  const t=byId[hit.id];
  showPanel(t); updateCrumbs(t);
  focusOn(t);
});
/* =====================  VIEW CONTROLS  ===================== */
const bAll=document.getElementById('bAll');
if(bAll && showAll){ bAll.classList.add('active'); bAll.textContent='Exit show-all'; }  // reflect default mode
document.getElementById('bFit').onclick=()=>{ if(Graph) Graph.zoomToFit(800,60); };

/* expand or collapse the entire tree; expandAll seeds any never-shown node beside its parent
   (NODES is in parent-before-child order, so parents are positioned first) */
function setEverything(expanded){
  NODES.forEach(n=>{ if(n.parent) n.collapsed = !expanded; });
  ROOT.collapsed=false;
  if(expanded) NODES.forEach(n=>{ if(n.x===undefined){ const p=byId[n.parent]||{};
    n.x=(p.x||0)+(Math.random()-.5)*30; n.y=(p.y||0)+(Math.random()-.5)*30; n.z=(p.z||0)+(Math.random()-.5)*30; }});
}
if(bAll) bAll.onclick=()=>{
  showAll=!showAll;
  bAll.classList.toggle('active',showAll);
  bAll.textContent = showAll?'Exit show-all':'Show all';
  setEverything(showAll);
  refresh();
  if(Graph.d3ReheatSimulation) Graph.d3ReheatSimulation();
  updateCrumbs(ROOT);
  setTimeout(()=>{ try{ Graph.zoomToFit(1100,60); }catch(e){} }, showAll?1300:500);
};

document.getElementById('bReset').onclick=()=>{
  showAll=true; if(bAll){ bAll.classList.add('active'); bAll.textContent='Exit show-all'; }
  setEverything(true);                                 // back to the default: all bubbles visible
  refresh(); updateCrumbs(ROOT); panel.classList.remove('open');
  if(Graph.d3ReheatSimulation) Graph.d3ReheatSimulation();
  // no zoom-to-fit — Reset must NOT zoom the camera out (leave the view where it is)
};
window.addEventListener('resize',()=>{ if(Graph){Graph.width(elGraph.clientWidth).height(elGraph.clientHeight);} });
