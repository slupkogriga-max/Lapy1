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
   const blocked=Object.entries(B).some(([q,s])=>{const[x,y]=q.split(',');return s.k==='cup'&&s.clan!==p.clan&&d(c,{x:x*T+30,y:y*T+30})<400});
   const busy=B[k]||RT.some(r=>d(r,c)<350)||[...online.values()].some(q=>Math.abs(q.x-c.x)<48&&Math.abs(q.y-c.y)<48);
   if(busy||(blocked&&m.k!=='bomb')||!pay(p,m.k==='bomb'?{bomb:1}:COST[m.k]))return send(ws,{t:'chat',s:'Здесь нельзя или не хватает ресурсов'});
   const s=B[k]={k:m.k,hp:HP[m.k],clan:p.clan};if(m.k==='chest')s.inv={};
   if(m.k==='bomb')setTimeout(()=>{delete B[k];for(const q in B){const[x,y]=q.split(',');if(d(c,{x:x*T+30,y:y*T+30})<95)damage(q,160)}
    online.forEach(o=>d(o,c)<130&&hurt(o,70));all({t:'boom',x:c.x,y:c.y})},3000)}
  if(m.t==='heal'&&p.hp<100&&cd('m',2000)&&pay(p,{med:1}))p.hp=Math.min(100,p.hp+50);
  if(m.t==='chat'&&cd('t',800))all({t:'chat',s:(p.tag?'['+p.tag+'] ':'')+p.name+': '+String(m.s).slice(0,120)});
  if(m.t==='emo'&&cd('e',800)){p.emo=String(m.e).slice(0,4);p.emoT=now+2500}
 })};
setInterval(()=>{if(!online.size)return;const now=Date.now(),L=Object.entries(B).map(([k,s])=>{const[x,y]=k.split(',');return{x:x*T,y:y*T,k:s.k,hp:s.hp,open:s.open,lock:s.lock}});online.forEach((p,ws)=>{const near=o=>Math.abs(o.x-p.x)<1000&&Math.abs(o.y-p.y)<800;
 send(ws,{t:'s',me:{x:p.x,y:p.y,hp:p.hp,inv:p.inv,tp:p.tp},on:online.size,
 p:[...online.values()].filter(near).map(q=>({id:q.id,x:q.x,y:q.y,a:q.a||0,n:q.name,tag:q.tag,sp:q.sp,hp:q.hp,j:q.air>now,e:q.emoT>now?q.emo:''})),
 n:nodes.filter(n=>n.hp>0&&near(n)),c:crates.filter(c=>c.t<now&&near(c)),
 b:L.filter(near)});p.tp=0})},66);
return{join,online,save}}
const worlds=[...Array(COUNT)].map((_,i)=>world(old[i]||{b:{},p:{}}));
setInterval(()=>fs.writeFile('world.json',JSON.stringify({w:worlds.map(w=>w.save)}),()=>{}),30000);
const srv=http.createServer((q,r)=>{r.setHeader('access-control-allow-origin','*');
 if(q.url==='/list')return r.end(JSON.stringify(worlds.map(w=>w.online.size)));
 r.setHeader('content-type','text/html;charset=utf-8');r.end(fs.readFileSync(__dirname+'/index.html'))});
const wss=new WebSocketServer({server:srv,maxPayload:2000});
wss.on('connection',(ws,q)=>(worlds[+new URL(q.url,'http://x').searchParams.get('s')]||worlds[0]).join(ws));
srv.listen(process.env.PORT||3000,()=>console.log('Сервер запущен, порт '+(process.env.PORT||3000)));
