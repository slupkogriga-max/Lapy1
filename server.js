const http=require('http'),fs=require('fs'),crypto=require('crypto'),{WebSocketServer}=require('ws');
const W=8000,T=60,rnd=n=>Math.random()*n,d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const COST={wall:{wood:50},door:{wood:80,metal:20},cup:{wood:200},chest:{wood:100},lock:{metal:30},bomb:{sulfur:80,metal:30},gun:{metal:100,wood:50},ammo:{metal:10,sulfur:10},med:{wood:30}};
const HP={wall:300,door:200,cup:150,chest:150,bomb:1},RES=['wood','stone','metal','sulfur'];
const send=(ws,o)=>ws.readyState===1&&ws.send(JSON.stringify(o));
const MAX=70,COUNT=10;
let old=[];try{old=JSON.parse(fs.readFileSync('world.json')).w||[]}catch{}
function world(save){
if(!save.rt){save.rt=[];while(save.rt.length<5){const r={x:600+rnd(W-1200),y:600+rnd(W-1200)};
 if(save.rt.every(o=>d(o,r)>1500)&&!Object.keys(save.b).some(k=>{const[x,y]=k.split(',');return d(r,{x:x*T,y:y*T})<450}))save.rt.push(r)}}
const RT=save.rt;
const nodes=[...Array(1600)].map((_,i)=>({id:i,k:i%4,x:rnd(W),y:rnd(W),hp:5}));
let crates=RT.flatMap(r=>[0,1,2,3].map(()=>({x:r.x+rnd(300)-150,y:r.y+rnd(300)-150,t:0})));
const B=save.b,P=save.p,online=new Map();
const all=o=>online.forEach((p,ws)=>send(ws,o));
const key=(x,y)=>Math.floor(x/T)+','+Math.floor(y/T);
const solid=(x,y,p)=>[[-16,-16],[16,-16],[-16,16],[16,16]].some(([a,c])=>{const s=B[key(x+a,y+c)];return s&&s.k!=='bomb'&&!(s.k==='door'&&s.open)});
const spawn=p=>{do{p.x=300+rnd(W-600);p.y=300+rnd(W-600)}while(solid(p.x,p.y));p.hp=100};
const give=(p,o)=>{for(const k in o)p.inv[k]=(p.inv[k]||0)+o[k]};
const pay=(p,c)=>{if(Object.keys(c).some(k=>(p.inv[k]||0)<c[k]))return false;for(const k in c)p.inv[k]-=c[k];return true};
function hurt(p,n){p.hp-=n;if(p.hp>0)return;
 crates.push({x:p.x,y:p.y,t:0,bag:p.inv});p.inv={};all({t:'chat',s:'💀 '+p.name+' погиб'});spawn(p);p.tp=1}
function damage(k,n){const s=B[k];if(s&&(s.hp-=n)<=0){if(s.inv){const[x,y]=k.split(',');crates.push({x:x*T+30,y:y*T+30,t:0,bag:s.inv})}delete B[k]}}
const join=ws=>{let p,last={};
 ws.on('close',()=>online.delete(ws));ws.on('error',()=>{});
 ws.on('message',raw=>{let m;try{m=JSON.parse(raw)}catch{return}if(!m)return;const now=Date.now();
  if(m.t==='join'){
   if(online.size>=MAX&&![...online.values()].includes(P[m.token]))return ws.close(4000);
   const tok=P[m.token]?m.token:crypto.randomUUID();
   for(const[o,q]of online)if(q===P[tok])o.close();
   p=P[tok];if(!p){p=P[tok]={inv:{wood:100},id:tok.slice(0,8)};spawn(p)}
   p.name=String(m.name||'Выживший').slice(0,14);p.sp=m.sp==='cat'?'cat':'dog';
   p.tag=String(m.clan||'').slice(0,6);p.clan=p.tag?p.tag+':'+String(m.pass||'').slice(0,20):p.id;
   online.set(ws,p);p.tp=1;return send(ws,{t:'init',token:tok,id:p.id,rt:RT,W})}
  if(!p||online.get(ws)!==p)return;
  const cd=(k,ms)=>now-(last[k]||0)<ms?false:(last[k]=now,true);
  const a=Number.isFinite(m.a)?m.a:0,fx=p.x+Math.cos(a)*65,fy=p.y+Math.sin(a)*65;
  if(m.t==='move'){
   const dt=Math.min((now-(last.mv||now))/1000,.5);last.mv=now;p.a=a;
   if(m.j&&cd('j',900))p.air=now+500;
   if(p.tp)return;
   if(Number.isFinite(m.x+m.y)&&d(p,m)<330*dt+40&&m.x>0&&m.y>0&&m.x<W&&m.y<W&&!solid(m.x,m.y)){p.x=m.x;p.y=m.y}else p.tp=1}
  if(m.t==='hit'&&cd('h',450)){
   const f={x:fx,y:fy},n=nodes.find(n=>n.hp>0&&d(n,f)<55);
   if(n){give(p,{[RES[n.k]]:10});if(--n.hp<=0)setTimeout(()=>{n.hp=5},90000)}
   damage(key(fx,fy),10);
   online.forEach(q=>{if(q!==p&&q.clan!==p.clan&&d(q,f)<45&&!(q.air>now))hurt(q,15)})}
  if(m.t==='shoot'&&p.inv.gun&&cd('s',250)&&pay(p,{ammo:1})){
   let x=p.x,y=p.y;for(let i=0;i<(m.aim?60:40);i++){x+=Math.cos(a)*15;y+=Math.sin(a)*15;
    const q=[...online.values()].find(q=>q!==p&&q.clan!==p.clan&&!(q.air>now)&&d(q,{x,y})<20);
    if(q){hurt(q,25);break}if(solid(x,y)){damage(key(x,y),3);break}}
   all({t:'shot',l:[p.x,p.y,x,y]})}
  if(m.t==='use'&&cd('u',300)){
   const k=key(fx,fy),s=B[k],c=crates.find(c=>c.t<now&&d(c,p)<80);
   if(c){if(c.bag){give(p,c.bag);crates=crates.filter(x=>x!==c)}else{give(p,{metal:40,sulfur:40,ammo:10});c.t=now+90000}}
   else if(s&&(s.k==='door'||s.k==='chest')){
    if(s.lock&&s.clan!==p.clan)return send(ws,{t:'chat',s:'🔒 Заперто'});
    if(!s.lock&&s.clan===p.clan&&pay(p,{lock:1})){s.lock=1;send(ws,{t:'chat',s:'🔒 Замок поставлен'})}
    else if(s.k==='door'){s.open=!s.open}
    else send(ws,{t:'chest',a,inv:s.inv})}}
  if(m.t==='chest'&&cd('c',300)){const s=B[key(fx,fy)];if(!s||s.k!=='chest'||(s.lock&&s.clan!==p.clan))return;
   const from=m.put?p.inv:s.inv,to=m.put?s.inv:p.inv;
   for(const r of [...RES,'ammo','med','bomb']){if(from[r]){to[r]=(to[r]||0)+from[r];from[r]=0}}send(ws,{t:'chest',a,inv:s.inv})}
  if(m.t==='craft'&&Object.hasOwn(COST,m.k)&&!['wall','door','cup','chest'].includes(m.k)){
   if(m.k==='gun'&&p.inv.gun)return;if(pay(p,COST[m.k]))give(p,{[m.k]:m.k==='ammo'?10:1});else send(ws,{t:'chat',s:'Не хватает ресурсов'})}
  if(m.t==='build'&&Object.hasOwn(HP,m.k)&&cd('b',300)){
   const k=key(fx,fy),[gx,gy]=k.split(',').map(Number),c={x:gx*T+30,y:gy*T+30};
   const blocked=Object.en
