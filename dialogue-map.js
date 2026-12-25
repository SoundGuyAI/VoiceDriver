import { dungeonRows, outsideRows, validateTree } from './story-tree-data.js';
const $=id=>document.getElementById(id);
const kind=document.querySelector('[data-map]').dataset.map;
const rows=kind==='dungeon'?dungeonRows:outsideRows;
const create=(tag,text,classes)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(classes)e.className=classes;return e;};
const svg=(tag,attrs={})=>{const el=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el;};
const link=(text,href,cls)=>Object.assign(create('a',text,cls),{href});
const kindLabel={end:'End',join:'Paths rejoin','join-end':'Shared ending',pass:'Skip',approach:'Approach'};
const frame=$('story-tree'),notes=$('scene-notes'),toggle=$('map-reveal'),content=$('map-content');
const items=new Map(), wires=[];
let surface,labels,playback;
function connect(){
 if(content.hidden||!surface)return;
 const b=frame.getBoundingClientRect();surface.setAttribute('viewBox',`0 0 ${b.width} ${b.height}`);
 const place=el=>{const r=el.getBoundingClientRect();return {x:r.x-b.x+r.width/2,y:r.y-b.y,w:r.width,h:r.height};};
 for(const wire of wires){
   const from=place(items.get(wire.from));const to=place(items.get(wire.to));
   const sx=from.x+(wire.count===2?(wire.index===0?-1:1)*Math.min(34,from.w*.22):0);
   const sy=from.y+from.h,tx=to.x,ty=to.y-3,dy=ty-sy;
   const fan=wire.joinEarly?wires.filter(other=>other.joinEarly&&other.to===wire.to).indexOf(wire):-1;
   const trunk=tx-Math.min(12,tx*.15)*(3-fan),lead=Math.min(38,dy*.25);
   wire.path.setAttribute('d',wire.joinEarly?`M ${sx} ${sy} C ${sx} ${sy+lead*.55}, ${trunk} ${sy+lead*.45}, ${trunk} ${sy+lead} L ${trunk} ${ty-14} Q ${trunk} ${ty-4}, ${tx} ${ty}`:`M ${sx} ${sy} C ${sx} ${sy+dy*.56}, ${tx} ${ty-dy*.56}, ${tx} ${ty}`);
   if(wire.label){
     const shared=wires.some(other=>other!==wire&&other.label&&other.to===wire.to);
     const t=shared&&b.width<410?.30:.50,u=1-t;
     if(wire.joinEarly){wire.label.style.left=`${(sx+trunk)/2}px`;wire.label.style.top=`${sy+lead/2}px`;continue;}
     wire.label.style.left=`${sx*(u*u*u+3*u*u*t)+tx*(3*u*t*t+t*t*t)}px`;
     wire.label.style.top=`${sy*u*u*u+3*(sy+dy*.56)*u*u*t+3*(ty-dy*.56)*u*t*t+ty*t*t*t}px`;
   }
 }
}
function prepare(){
 const index=validateTree(rows);
 surface=svg('svg',{class:'map-wires','aria-hidden':'true',focusable:'false'});
 const defs=svg('defs');
 for(const kind of ['route','end']){
   const tip=svg('marker',{id:`tip-${kind}`,viewBox:'0 0 8 8',refX:6,refY:4,markerWidth:5,markerHeight:5,orient:'auto-start-reverse'});
   tip.append(svg('path',{d:'M 0 0 L 8 4 L 0 8 Z',class:`tip-${kind}`}));defs.append(tip);
 }
 surface.append(defs);
 labels=create('div',null,'map-edge-labels');labels.setAttribute('aria-hidden','true');
 const grid=create('div',null,'map-grid');frame.append(surface,grid,labels);
 notes.append(create('h2','Scene notes','scene-heading'),create('p','The spoken lines, branch conditions, and destinations are all listed below.','scene-deck'));
 for(const [i,row] of rows.entries()){
   const retryLane=kind==='outside'&&row.length===1&&row[0].id.startsWith('retry-');
   const lane=create('div',null,retryLane?'map-row map-retry-lane':'map-row');lane.style.setProperty('--lanes',retryLane?2:row.length);grid.append(lane);
   for(const n of row){
     const card=create('article',null,`map-node${n.kind?` map-${n.kind}`:''}`);card.id=n.id;card.tabIndex=-1;items.set(n.id,card);
     const eyebrow=create('p',kindLabel[n.kind]||(!i?'Start':'Scene'),'node-kicker');
     const title=create('h2');title.append(link(n.title,`#read-${n.id}`));card.append(eyebrow,title,create('p',n.summary,'node-summary'));
     card.append(create('div',null,'map-card-actions'));
     if(n.note)card.append(create('p',n.note.split('. ')[0]+'.','node-retry'));
     lane.append(card);
     const detail=create('section',null,'scene-detail');detail.id=`read-${n.id}`;detail.tabIndex=-1;
     const heading=create('div',null,'scene-title');heading.append(create('h3',n.title),link('↑ Tree',`#${n.id}`,'back-to-node'));detail.append(heading,create('p',n.summary));
     if(n.note)detail.append(create('p',n.note,'scene-retry'));
     for(const {label,lines} of n.lines||[]){if(label)detail.append(create('h4',label));const body=create('div',null,'scene-lines');for(const line of lines)body.append(create('p',line));detail.append(body);}
     if(n.edges.length){
       const list=create('ul',null,'scene-answers');
       for(const [j,e] of n.edges.entries()){
         const target=index.get(e.to).node;const cls=target.kind==='end'?'end':'route';
         const path=svg('path',{class:`wire-${cls}`,'marker-end':`url(#tip-${cls})`,'data-from':n.id,'data-to':target.id});surface.append(path);
         const badge=e.label?create('span',e.label,`edge-badge edge-${cls}`):null;if(badge)labels.append(badge);
         wires.push({from:n.id,to:e.to,path,label:badge,count:n.edges.length,index:j,joinEarly:e.joinEarly});
         const line=create('li');line.append(link(`${e.label||'Continue'} → ${target.title}`,`#${e.to}`),create('span',e.description));list.append(line);
       }
       detail.append(list);
     }
     notes.append(detail);
   }
 }
 new ResizeObserver(connect).observe(frame);
 const setup=$('map-playback-setup');
 setup.append(Object.assign(create('button','Set up tree playback','map-playback-entry'),{type:'button'}));
 setup.firstElementChild.addEventListener('click',async()=>{
   const button=setup.firstElementChild;button.disabled=true;
   try{const {mountMapPlayback}=await import('./map-playback.js');playback=mountMapPlayback(kind,setup,$('map-playback-display'),items,wires);$('map-parked').focus({preventScroll:true});}
   catch{button.disabled=false;button.textContent='Retry setting up tree playback';}
 });
}
toggle.addEventListener('click',()=>{
 if(!surface){try{prepare();}catch{frame.replaceChildren(create('p','The story tree could not load.','map-error'));}}
 const reveal=content.hidden;content.hidden=!reveal;toggle.setAttribute('aria-expanded',String(reveal));toggle.textContent=reveal?'Hide the tree':'Reveal the tree';
 if(reveal){playback?.show();requestAnimationFrame(connect);}else playback?.hide();
});

// Enable the gate only after its handler is attached.
toggle.disabled=false;
