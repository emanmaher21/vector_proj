/* ---------- math ---------- */
const D2R=Math.PI/180;
const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
const mul=(a,k)=>a.map(v=>v*k), dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>Math.hypot(a[0],a[1],a[2]);
const SYS={
  cart:{name:'Cartesian (x, y, z)',f:['x','y','z'],ang:[],hat:['x̂','ŷ','ẑ']},
  cyl:{name:'Cylindrical (ρ, φ, z)',f:['ρ','φ','z'],ang:[1],hat:['ρ̂','φ̂','ẑ']},
  sph:{name:'Spherical (r, θ, φ)',f:['r','θ','φ'],ang:[1,2],hat:['r̂','θ̂','φ̂']}
};
function toCart(s,c){
  if(s==='cyl')return [c[0]*Math.cos(c[1]),c[0]*Math.sin(c[1]),c[2]];
  if(s==='sph')return [c[0]*Math.sin(c[1])*Math.cos(c[2]),c[0]*Math.sin(c[1])*Math.sin(c[2]),c[0]*Math.cos(c[1])];
  return c.slice();
}
function fromCart(s,p){
  const r=norm(p),rho=Math.hypot(p[0],p[1]),phi=rho<1e-12?0:Math.atan2(p[1],p[0]);
  if(s==='cyl')return [rho,phi,p[2]];
  if(s==='sph')return [r,r<1e-12?0:Math.acos(Math.max(-1,Math.min(1,p[2]/r))),phi];
  return p.slice();
}
/* local unit vectors of a system at point p (Cartesian components) */
function basis(s,p){
  if(s==='cart')return [[1,0,0],[0,1,0],[0,0,1]];
  const c=fromCart('sph',p),th=c[1],ph=c[2],cp=Math.cos(ph),sp=Math.sin(ph);
  if(s==='cyl')return [[cp,sp,0],[-sp,cp,0],[0,0,1]];
  const st=Math.sin(th),ct=Math.cos(th);
  return [[st*cp,st*sp,ct],[ct*cp,ct*sp,-st],[-sp,cp,0]];
}
const vecToCart=(s,v,p)=>{const B=basis(s,p);return add(add(mul(B[0],v[0]),mul(B[1],v[1])),mul(B[2],v[2]))};
const vecFromCart=(s,v,p)=>basis(s,p).map(b=>dot(v,b));

/* ---------- state ---------- */
const S={tab:'vec',op:{vec:'convert',pt:'convert'},unit:'deg',view:'3d',yaw:3.9,pitch:0.5,zoom:1,scene:null};
const OPS={
  vec:[['convert','تحويل الإحداثيات'],['add','الجمع A + B'],['sub','الطرح A − B'],['dot','الضرب القياسي A · B'],['cross','الضرب الاتجاهي A × B']],
  pt:[['convert','تحويل الإحداثيات'],['add','الجمع P₁ + P₂'],['sub','الطرح P₁ − P₂'],['dist','المسافة بين النقاط']]
};
const DEF={
  convert_vec:{sys:'cyl',v:[3,2,1],p:[4,40,2]},
  A:[3,2,1],B:[1,4,2],
  convert_pt:{sys:'sph',c:[5,50,60]},
  P1:{sys:'cart',c:[4,1,2]},P2:{sys:'cyl',c:[2,120,3]}
};
const $=id=>document.getElementById(id);
(function(){const c=(s,a)=>a.map((v,i)=>SYS[s].ang.includes(i)?v*D2R:v);
  DEF.convert_vec.p=c('cyl',DEF.convert_vec.p);DEF.convert_pt.c=c('sph',DEF.convert_pt.c);DEF.P2.c=c('cyl',DEF.P2.c)})();
const angUnit=()=>S.unit==='deg'?D2R:1;
const fmt=n=>{const d=+$('dec').value;let v=Math.abs(n)<Math.pow(10,-d)/2?0:n;return (+v.toFixed(d)).toString()};
const fmtV=a=>'( '+a.map(fmt).join(' , ')+' )';
const fmtSys=(s,c)=>{const k=S.unit==='deg'?'°':' rad';return '( '+c.map((v,i)=>SYS[s].ang.includes(i)?fmt(v/angUnit())+k:fmt(v)).join(' , ')+' )'};

/* ---------- form building ---------- */
function trio(id,s,vals,vec){
  const f=SYS[s].f;vals=showTrio(s,vals,vec);
  return '<div class="trio">'+f.map((n,i)=>{
    const isA=!vec&&SYS[s].ang.includes(i),lab=n+(isA?(S.unit==='deg'?' (°)':' (rad)'):'');
    return `<label class="fld"><span>${lab}</span><input type="number" step="any" id="${id}_${i}" value="${vals[i]}"></label>`}).join('')+'</div>';
}
function sysSelect(id,s){
  return `<select id="${id}_sys" aria-label="نظام الإحداثيات">`+Object.keys(SYS).map(k=>`<option value="${k}"${k===s?' selected':''}>${SYS[k].name}</option>`).join('')+'</select>';
}
function group(color,title,sel,body){
  return `<div class="group"><div class="gh"><b><span class="dot" style="background:var(${color})"></span>${title}</b>${sel}</div>${body}</div>`;
}
const keep={};   /* remembered values per field group so switching op keeps data */
function buildForm(){
  const t=S.tab,op=S.op[t],el=$('form');let h='';
  if(t==='vec'&&op==='convert'){
    const d=keep.vc||DEF.convert_vec;
    h=group('--ca','المتجه V',sysSelect('vc',d.sys),trio('vc',d.sys,d.v,true))+
      group('--cp','نقطة تأثير المتجه (بنفس النظام)','',trio('vcp',d.sys,d.p))+
      '<p class="hint">مركبات المتجه في النظام الأسطواني والكروي تعتمد على موضع النقطة، فلازم نحدد النقطة اللي المتجه موجود عندها.</p>';
  }else if(t==='vec'){
    const vp=keep.VP||{sys:'cart',c:[0,0,0]},va=keep.VA||{sys:'cart',v:DEF.A},vb=keep.VB||{sys:'cart',v:DEF.B};
    h=group('--cp','نقطة الحساب P (المتجهات معرّفة عندها)',sysSelect('VP',vp.sys),trio('VP',vp.sys,vp.c))+
      group('--ca','المتجه A (مركباته عند P)',sysSelect('VA',va.sys),trio('VA',va.sys,va.v,true))+
      group('--cb','المتجه B (مركباته عند P)',sysSelect('VB',vb.sys),trio('VB',vb.sys,vb.v,true))+
      '<p class="hint">كل متجه ممكن تدخله بأي نظام. بيتحول لـ Cartesian عند النقطة P، وبعد العملية النتيجة بتظهر في الأنظمة التلاتة عند نفس النقطة.</p>';
  }else if(op==='convert'){
    const d=keep.pc||DEF.convert_pt;
    h=group('--cp','النقطة P',sysSelect('pc',d.sys),trio('pc',d.sys,d.c));
  }else{
    const a=keep.P1||DEF.P1,b=keep.P2||DEF.P2;
    h=group('--ca','النقطة P₁',sysSelect('P1',a.sys),trio('P1',a.sys,a.c))+group('--cb','النقطة P₂',sysSelect('P2',b.sys),trio('P2',b.sys,b.c));
  }
  el.innerHTML=h;
}
/* values shown in fields are in the user's unit; keep() stores internal copy */
function readTrio(id,s,vec){
  const out=[];
  for(let i=0;i<3;i++){
    const raw=$(id+'_'+i).value;const v=parseFloat(raw);
    if(raw.trim()===''||!isFinite(v))return null;
    out.push(!vec&&SYS[s].ang.includes(i)?v*angUnit():v);
  }
  return out;
}
function showTrio(s,c,vec){return c.map((v,i)=>+((!vec&&SYS[s].ang.includes(i))?v/angUnit():v).toFixed(6))}
function setOps(){
  const t=S.tab;
  $('ops').innerHTML=OPS[t].map(([k,n])=>`<button type="button" data-op="${k}" aria-pressed="${S.op[t]===k}">${n}</button>`).join('');
}

/* ---------- compute ---------- */
const F={
 vconv:`Cyl → Cart   Ax = Aρ·cosφ − Aφ·sinφ
              Ay = Aρ·sinφ + Aφ·cosφ
              Az = Az
Sph → Cart   Ax = Ar·sinθcosφ + Aθ·cosθcosφ − Aφ·sinφ
              Ay = Ar·sinθsinφ + Aθ·cosθsinφ + Aφ·cosφ
              Az = Ar·cosθ − Aθ·sinθ
Cart → أي نظام: المركبة = A · (وحدة الاتجاه عند النقطة)`,
 add:`A + B = (Ax+Bx , Ay+By , Az+Bz)
|A+B| = √(x² + y² + z²)`,
 sub:`A − B = (Ax−Bx , Ay−By , Az−Bz)
|A−B| = √(x² + y² + z²)`,
 dot:`A·B = AxBx + AyBy + AzBz = |A||B|cosθ
θ = acos( A·B / |A||B| )
proj_B A = (A·B / |B|²) · B`,
 cross:`A×B = ( AyBz − AzBy , AzBx − AxBz , AxBy − AyBx )
|A×B| = |A||B|sinθ  = مساحة متوازي الأضلاع
A×B عمودي على A وعلى B`,
 pconv:`Cart → Cyl   ρ = √(x²+y²) , φ = atan2(y,x) , z = z
Cart → Sph   r = √(x²+y²+z²) , θ = acos(z/r) , φ = atan2(y,x)
Cyl → Cart   x = ρcosφ , y = ρsinφ , z = z
Sph → Cart   x = r·sinθcosφ , y = r·sinθsinφ , z = r·cosθ
(θ = الزاوية من محور z ، φ = الزاوية في المستوى xy)`,
 padd:`P₁ + P₂ = (x₁+x₂ , y₁+y₂ , z₁+z₂)
تتم العملية بعد تحويل النقطتين إلى Cartesian`,
 pdist:`d = |P₂ − P₁| = √( (x₂−x₁)² + (y₂−y₁)² + (z₂−z₁)² )
Cyl:  d² = ρ₁² + ρ₂² − 2ρ₁ρ₂·cos(φ₂−φ₁) + (z₂−z₁)²
Sph:  d² = r₁² + r₂² − 2r₁r₂·[cosθ₁cosθ₂ + sinθ₁sinθ₂·cos(φ₂−φ₁)]
المنتصف M = (P₁ + P₂) / 2`,
 psub:`P₁ − P₂ = (x₁−x₂ , y₁−y₂ , z₁−z₂)  ← متجه الإزاحة من P₂ إلى P₁
d = |P₁ − P₂|`
};
const rows=(a)=>a;
function allSys(c,label){return Object.keys(SYS).map(k=>[SYS[k].name,fmtSys(k,fromCart(k,c))])}
function angleBetween(a,b){const n=norm(a)*norm(b);return n<1e-12?null:Math.acos(Math.max(-1,Math.min(1,dot(a,b)/n)))}
const angStr=r=>r===null?'غير معرّفة':(S.unit==='deg'?fmt(r/D2R)+'°':fmt(r)+' rad');

function compute(){
  const t=S.tab,op=S.op[t],sc={items:[],legend:[]},cards=[];let formula='';
  const bad=()=>{throw new Error('bad')};
  const L=(kind,c,label)=>sc.legend.push({kind,c,label});
  if(t==='vec'&&op==='convert'){
    const s=$('vc_sys').value,v=readTrio('vc',s,true),p=readTrio('vcp',s);if(!v||!p)bad();
    keep.vc={sys:s,v,p};
    const pc=toCart(s,p),vc=vecToCart(s,v,pc);
    cards.push({title:'المتجه V في كل الأنظمة',rows:Object.keys(SYS).map(k=>[SYS[k].name,fmtV(vecFromCart(k,vc,pc))]).concat([['|V|',fmt(norm(vc))]]),note:'المركبات محسوبة عند النقطة المحددة.'});
    cards.push({title:'نقطة التأثير في كل الأنظمة',rows:allSys(pc)});
    sc.items.push({t:'vec',a:pc,b:add(pc,vc),label:'V',c:'--ca',w:3});
    sc.items.push({t:'pt',p:pc,label:'P',c:'--cp',drop:true});
    SYS[s].hat.forEach((h,i)=>sc.items.push({t:'hat',p:pc,d:basis(s,pc)[i],label:h}));
    L('vec','--ca','المتجه V');L('pt','--cp','نقطة التأثير P');L('hat','--axis','اتجاهات النظام عند P');
    formula=F.vconv;
  }else if(t==='vec'){
    const sp=$('VP_sys').value,sa=$('VA_sys').value,sb=$('VB_sys').value,cpv=readTrio('VP',sp),va=readTrio('VA',sa,true),vb=readTrio('VB',sb,true);
    if(!cpv||!va||!vb)bad();
    keep.VP={sys:sp,c:cpv};keep.VA={sys:sa,v:va};keep.VB={sys:sb,v:vb};
    const pc=toCart(sp,cpv),A=vecToCart(sa,va,pc),B=vecToCart(sb,vb,pc);
    const vs=R=>['cyl','sph'].map(k=>['R في '+SYS[k].name.split(' ')[0],fmtV(vecFromCart(k,R,pc))]);
    const base=[{t:'vec',a:[0,0,0],b:A,label:'A',c:'--ca',w:3},{t:'vec',a:[0,0,0],b:B,label:'B',c:'--cb',w:3}];
    sc.items.push(...base);L('vec','--ca','A');L('vec','--cb','B');
    const info=[['|A|',fmt(norm(A))],['|B|',fmt(norm(B))],['P (Cartesian)',fmtV(pc)]];
    if(op==='add'||op==='sub'){
      const R=op==='add'?add(A,B):sub(A,B);
      cards.push({title:op==='add'?'A + B':'A − B',big:true,rows:[['المتجه',fmtV(R)],['المقدار |R|',fmt(norm(R))],...vs(R)]});
      cards.push({title:'المتجهان',rows:[['A (Cartesian)',fmtV(A)],['B (Cartesian)',fmtV(B)],...info]});
      sc.items.push({t:'vec',a:[0,0,0],b:R,label:op==='add'?'A+B':'A−B',c:'--cr',w:3.5});L('vec','--cr',op==='add'?'A + B':'A − B');
      if(op==='add'){
        sc.items.push({t:'seg',a:A,b:R,c:'--cb'},{t:'seg',a:B,b:R,c:'--ca'});L('seg','--axis','متوازي الأضلاع');
      }else sc.items.push({t:'seg',a:B,b:A,c:'--cr'});
      formula=F[op];
    }else if(op==='dot'){
      const d=dot(A,B),th=angleBetween(A,B),bb=dot(B,B),pr=bb<1e-12?[0,0,0]:mul(B,d/bb);
      cards.push({title:'الضرب القياسي',big:true,rows:[['A · B',fmt(d)],['الزاوية بين A و B',angStr(th)],['cosθ',th===null?'—':fmt(Math.cos(th))]]});
      cards.push({title:'الإسقاط',rows:[['مركبة A على B',bb<1e-12?'—':fmt(d/Math.sqrt(bb))],['المتجه المسقط',fmtV(pr)],['حالة',Math.abs(d)<1e-9?'متعامدان':(th!==null&&th<1e-6?'متوازيان':'—')]]});
      cards.push({title:'المتجهان',rows:[['A (Cartesian)',fmtV(A)],['B (Cartesian)',fmtV(B)],...info]});
      sc.items.push({t:'seg',a:A,b:pr,c:'--axis'},{t:'vec',a:[0,0,0],b:pr,label:'proj',c:'--cr',w:3.5});
      L('vec','--cr','إسقاط A على B');L('seg','--axis','العمود من A');formula=F.dot;
    }else{
      const C=cross(A,B),th=angleBetween(A,B);
      cards.push({title:'الضرب الاتجاهي',big:true,rows:[['A × B',fmtV(C)],['المقدار |A×B|',fmt(norm(C))],['مساحة المتوازي',fmt(norm(C))],...vs(C).map(r=>[r[0].replace('R','A×B'),r[1]])]});
      cards.push({title:'تحقق',rows:[['A · (A×B)',fmt(dot(A,C))],['B · (A×B)',fmt(dot(B,C))],['الزاوية',angStr(th)],['B × A',fmtV(cross(B,A))]],note:'القيمتان الأوليان لازم تساويا صفر (التعامد).'});
      cards.push({title:'المتجهان',rows:[['A (Cartesian)',fmtV(A)],['B (Cartesian)',fmtV(B)],...info]});
      sc.items.push({t:'poly',pts:[[0,0,0],A,add(A,B),B],c:'--cr'});
      sc.items.push({t:'vec',a:[0,0,0],b:C,label:'A×B',c:'--cr',w:3.5});
      L('vec','--cr','A × B');L('poly','--cr','متوازي الأضلاع');formula=F.cross;
    }
    sc.items.forEach(i=>{['a','b','p'].forEach(k=>{if(i[k])i[k]=add(i[k],pc)});if(i.pts)i.pts=i.pts.map(q=>add(q,pc))});
    sc.items.push({t:'pt',p:pc,label:'P',c:'--cp'});L('pt','--cp','نقطة الحساب P');
    formula+='\n\nA و B بيتحولوا أولًا لـ Cartesian عند P (قوانين «تحويل الإحداثيات»)،\nوبعدها النتيجة بتتحول لكل نظام عند نفس P.';
  }else if(op==='convert'){
    const s=$('pc_sys').value,c=readTrio('pc',s);if(!c)bad();
    keep.pc={sys:s,c};
    const p=toCart(s,c);
    cards.push({title:'النقطة P في كل الأنظمة',big:true,rows:allSys(p)});
    cards.push({title:'مقادير مفيدة',rows:[['المسافة من الأصل',fmt(norm(p))],['البعد عن محور z',fmt(Math.hypot(p[0],p[1]))],['الإسقاط على xy',fmtV([p[0],p[1],0])]]});
    sc.items.push({t:'vec',a:[0,0,0],b:p,label:'',c:'--axis',w:1.5,dash:true},{t:'seg',a:[p[0],p[1],0],b:[0,0,0],c:'--axis'},{t:'pt',p,label:'P',c:'--cp',drop:true});
    L('pt','--cp','النقطة P');L('seg','--axis','الإسقاط على xy');formula=F.pconv;
  }else if(op==='dist'){
    const s1=$('P1_sys').value,s2=$('P2_sys').value,c1=readTrio('P1',s1),c2=readTrio('P2',s2);if(!c1||!c2)bad();
    keep.P1={sys:s1,c:c1};keep.P2={sys:s2,c:c2};
    const p1=toCart(s1,c1),p2=toCart(s2,c2),d=sub(p2,p1),dist=norm(d),m=mul(add(p1,p2),.5);
    cards.push({title:'المسافة بين P₁ و P₂',big:true,rows:[['المسافة d',fmt(dist)],['d²',fmt(dist*dist)],['الإزاحة (Δx, Δy, Δz)',fmtV(d)],['المسافة في المستوى xy',fmt(Math.hypot(d[0],d[1]))],['اتجاه P₁→P₂',dist<1e-12?'—':fmtV(mul(d,1/dist))]]});
    cards.push({title:'النقطتان',rows:[['P₁ (Cartesian)',fmtV(p1)],['P₂ (Cartesian)',fmtV(p2)],['المنتصف M',fmtV(m)],['|P₁| من الأصل',fmt(norm(p1))],['|P₂| من الأصل',fmt(norm(p2))]]});
    const k1=[p2[0],p1[1],p1[2]],k2=[p2[0],p2[1],p1[2]];
    sc.items.push({t:'seg',a:p1,b:k1,c:'--axis'},{t:'seg',a:k1,b:k2,c:'--axis'},{t:'seg',a:k2,b:p2,c:'--axis'});
    sc.items.push({t:'vec',a:p1,b:p2,label:'d = '+fmt(dist),c:'--cr',w:3.5});
    sc.items.push({t:'pt',p:m,label:'M',c:'--cp'},{t:'pt',p:p1,label:'P₁',c:'--ca',drop:true},{t:'pt',p:p2,label:'P₂',c:'--cb',drop:true});
    L('pt','--ca','P₁');L('pt','--cb','P₂');L('vec','--cr','المسافة d');L('pt','--cp','المنتصف M');L('seg','--axis','مركبات الإزاحة');
    formula=F.pdist;
  }else{
    const s1=$('P1_sys').value,s2=$('P2_sys').value,c1=readTrio('P1',s1),c2=readTrio('P2',s2);if(!c1||!c2)bad();
    keep.P1={sys:s1,c:c1};keep.P2={sys:s2,c:c2};
    const p1=toCart(s1,c1),p2=toCart(s2,c2),R=op==='add'?add(p1,p2):sub(p1,p2);
    cards.push({title:op==='add'?'P₁ + P₂':'P₁ − P₂',big:true,rows:allSys(R)});
    cards.push({title:'النقطتان (Cartesian)',rows:[['P₁',fmtV(p1)],['P₂',fmtV(p2)],['المسافة |P₁−P₂|',fmt(norm(sub(p1,p2)))],['المنتصف',fmtV(mul(add(p1,p2),.5))]]});
    sc.items.push({t:'vec',a:[0,0,0],b:p1,label:'',c:'--ca',w:1.3,dash:true},{t:'vec',a:[0,0,0],b:p2,label:'',c:'--cb',w:1.3,dash:true});
    if(op==='add'){
      sc.items.push({t:'seg',a:p1,b:R,c:'--axis'},{t:'seg',a:p2,b:R,c:'--axis'});
    }else sc.items.push({t:'vec',a:p2,b:p1,label:'P₁−P₂',c:'--cr',w:3});
    sc.items.push({t:'vec',a:[0,0,0],b:R,label:'',c:'--cr',w:1.3,dash:true});
    sc.items.push({t:'pt',p:p1,label:'P₁',c:'--ca',drop:true},{t:'pt',p:p2,label:'P₂',c:'--cb',drop:true},{t:'pt',p:R,label:op==='add'?'P₁+P₂':'P₁−P₂',c:'--cr',drop:true});
    L('pt','--ca','P₁');L('pt','--cb','P₂');L('pt','--cr','النتيجة');formula=op==='add'?F.padd:F.psub;
  }
  return {sc,cards,formula};
}
function renderResults(cards,anim){
  $('results').innerHTML=cards.map((c,n)=>`<div class="card res${anim?' enter':''}" style="--i:${n}"><h2>${c.title}</h2><table class="${c.big?'big':''}">${c.rows.map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('')}</table>${c.note?`<p class="note">${c.note}</p>`:''}</div>`).join('');
}
function renderLegend(l){
  $('legend').innerHTML=l.map(x=>`<span style="color:var(${x.c})"><i class="${x.kind==='pt'?'pt':(x.kind==='seg'||x.kind==='hat'?'ds':'')}" style="background:var(${x.c})"></i><span style="color:var(--muted)">${x.label}</span></span>`).join('');
}
function update(anim){
  try{
    const r=compute();$('err').textContent='';
    S.scene=r.sc;renderResults(r.cards,anim);renderLegend(r.sc.legend);$('formula').innerHTML=formulaHTML(r.formula);
  }catch(e){
    if(e.message!=='bad')throw e;
    $('err').textContent='أدخل أرقامًا صحيحة في كل الخانات.';
  }
  if(anim)startAnim();else{S.prog=1;draw()}
}

/* ---------- drawing ---------- */
const VIEWS={'3d':[3.9,0.5],xy:[0,Math.PI/2],xz:[0,0],yz:[-Math.PI/2,0]};
const cv=$('cv'),ctx=cv.getContext('2d');
let cssCache={};
const css=n=>cssCache[n]||(cssCache[n]=getComputedStyle(document.documentElement).getPropertyValue(n).trim());
function niceCeil(v){const e=Math.pow(10,Math.floor(Math.log10(v))),m=v/e;return (m<=1?1:m<=2?2:m<=5?5:10)*e}
function sceneMax(sc){
  let m=0;const up=p=>p.forEach(x=>m=Math.max(m,Math.abs(x)));
  if(sc)sc.items.forEach(i=>{if(i.p)up(i.p);if(i.a)up(i.a);if(i.b)up(i.b);if(i.pts)i.pts.forEach(up)});
  return m;
}
function draw(){
  cssCache={};
  const dpr=window.devicePixelRatio||1,r=cv.getBoundingClientRect(),W=Math.max(10,r.width),H=Math.max(10,r.height);
  if(cv.width!==Math.round(W*dpr)||cv.height!==Math.round(H*dpr)){cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr)}
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);
  const col=n=>css(n),bg=col('--bg'),ink=col('--ink'),muted=col('--muted'),axis=col('--axis'),grid=col('--grid');
  const Lx=niceCeil(Math.max(sceneMax(S.scene)*1.15,1)),step=Lx/5,scale=Math.min(W,H)*0.36/Lx*S.zoom;
  const cy_=Math.cos(S.yaw),sy_=Math.sin(S.yaw),cp=Math.cos(S.pitch),sp=Math.sin(S.pitch);
  const P=p=>{const x1=p[0]*cy_-p[1]*sy_,y1=p[0]*sy_+p[1]*cy_,up=p[2]*cp+y1*sp;return [W/2+x1*scale,H/2-up*scale]};
  const line=(a,b,c,w,dash)=>{const A=P(a),B=P(b);ctx.beginPath();ctx.moveTo(A[0],A[1]);ctx.lineTo(B[0],B[1]);ctx.strokeStyle=c;ctx.lineWidth=w||1;ctx.setLineDash(dash||[]);ctx.stroke();ctx.setLineDash([])};
  const text=(s,p,dx,dy,c,size,bold)=>{const A=P(p);ctx.font=(bold?'600 ':'')+(size||12)+'px '+css('--font');ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.lineWidth=4;ctx.strokeStyle=bg;ctx.lineJoin='round';ctx.strokeText(s,A[0]+dx,A[1]+dy);ctx.fillStyle=c;ctx.fillText(s,A[0]+dx,A[1]+dy)};
  const arrow=(a,b,c,w,dash)=>{
    const A=P(a),B=P(b);line(a,b,c,w,dash);
    const dx=B[0]-A[0],dy=B[1]-A[1],len=Math.hypot(dx,dy);if(len<6)return;
    const ux=dx/len,uy=dy/len,h=Math.min(11,len*0.4)+ (w||1)*0.8;
    ctx.beginPath();ctx.moveTo(B[0],B[1]);ctx.lineTo(B[0]-ux*h+uy*h*0.42,B[1]-uy*h-ux*h*0.42);ctx.lineTo(B[0]-ux*h-uy*h*0.42,B[1]-uy*h+ux*h*0.42);ctx.closePath();ctx.fillStyle=c;ctx.fill();
  };
  /* reference grid on the plane that matches the view */
  const flat=S.view==='xz'?'xz':S.view==='yz'?'yz':'xy';
  for(let k=-5;k<=5;k++){
    const v=k*step,m=Lx;
    const seg=flat==='xy'?[[[v,-m,0],[v,m,0]],[[-m,v,0],[m,v,0]]]:flat==='xz'?[[[v,0,-m],[v,0,m]],[[-m,0,v],[m,0,v]]]:[[[0,v,-m],[0,v,m]],[[0,-m,v],[0,m,v]]];
    seg.forEach(s=>line(s[0],s[1],grid,k===0?1.4:1));
  }
  /* axes */
  const ax=[[[1,0,0],'x'],[[0,1,0],'y'],[[0,0,1],'z']];
  ax.forEach(([d,n])=>{
    line(mul(d,-Lx),[0,0,0],axis,1,[4,4]);arrow([0,0,0],mul(d,Lx*1.02),axis,1.6);
    text(n,mul(d,Lx*1.1),0,0,ink,14,true);
    for(let k=1;k<=5;k++){const p=mul(d,k*step);const o=n==='z'?[-12,0]:[0,12];text(+(k*step).toFixed(3)+'',p,o[0],o[1],muted,10)}
  });
  const sc=S.scene;if(!sc)return;
  const pr=S.prog==null?1:S.prog,lp=(a,b)=>add(a,mul(sub(b,a),pr));
  const C=i=>col(i.c);
  sc.items.filter(i=>i.t==='poly').forEach(i=>{
    ctx.beginPath();i.pts.forEach((p,j)=>{const q=P(p);j?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1])});ctx.closePath();
    ctx.globalAlpha=.16*pr;ctx.fillStyle=C(i);ctx.fill();ctx.globalAlpha=1;ctx.strokeStyle=C(i);ctx.lineWidth=1;ctx.setLineDash([5,4]);ctx.stroke();ctx.setLineDash([]);
  });
  sc.items.filter(i=>i.t==='seg').forEach(i=>line(i.a,lp(i.a,i.b),C(i),1.2,[5,4]));
  sc.items.filter(i=>i.t==='hat').forEach(i=>{
    const e=add(i.p,mul(i.d,Lx*0.22));arrow(i.p,lp(i.p,e),axis,1.4,[3,3]);
    if(pr>.9)text(i.label,e,0,-10,ink,12,true);
  });
  sc.items.filter(i=>i.t==='vec').forEach(i=>{
    arrow(i.a,lp(i.a,i.b),C(i),i.w||2,i.dash?[5,4]:null);
    if(i.label&&pr>.9){const m=add(i.a,mul(sub(i.b,i.a),i.dash?1:0.5));text(i.label,m,0,-12,C(i),13,true)}
  });
  sc.items.filter(i=>i.t==='pt').forEach(i=>{
    if(i.drop&&S.view==='3d'&&Math.abs(i.p[2])>1e-9)line(i.p,[i.p[0],i.p[1],0],C(i),1,[3,4]);
    const q=P(i.p);ctx.beginPath();ctx.arc(q[0],q[1],5.5*Math.min(1,pr*1.6),0,Math.PI*2);ctx.fillStyle=C(i);ctx.fill();ctx.lineWidth=2;ctx.strokeStyle=bg;ctx.stroke();
    if(i.label&&pr>.5)text(i.label,i.p,0,-14,C(i),13,true);
  });
  const o=P([0,0,0]);ctx.beginPath();ctx.arc(o[0],o[1],3,0,Math.PI*2);ctx.fillStyle=ink;ctx.fill();
}

/* ---------- interaction ---------- */
function setView(v){
  S.view=v;if(VIEWS[v]){[S.yaw,S.pitch]=VIEWS[v]}
  document.querySelectorAll('#viewSeg button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===v)));
  draw();
}
let drag=null;
cv.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY};cv.setPointerCapture(e.pointerId)});
cv.addEventListener('pointermove',e=>{
  if(!drag)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag={x:e.clientX,y:e.clientY};
  if(S.view!=='3d'){S.view='3d';document.querySelectorAll('#viewSeg button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view==='3d')))}
  S.yaw-=dx*0.008;S.pitch=Math.max(-1.55,Math.min(1.55,S.pitch+dy*0.008));draw();
});
['pointerup','pointercancel'].forEach(n=>cv.addEventListener(n,()=>{drag=null}));
cv.addEventListener('wheel',e=>{e.preventDefault();S.zoom=Math.max(.3,Math.min(5,S.zoom*(e.deltaY<0?1.1:1/1.1)));draw()},{passive:false});
cv.addEventListener('dblclick',()=>{S.zoom=1;setView('3d')});
new ResizeObserver(()=>draw()).observe(cv);

document.querySelectorAll('#viewSeg button').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.view)));
$('tabSeg').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  S.tab=b.dataset.tab;document.querySelectorAll('#tabSeg button').forEach(x=>x.setAttribute('aria-selected',String(x===b)));
  setOps();buildForm();update(true);
});
$('ops').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  S.op[S.tab]=b.dataset.op;setOps();buildForm();update(true);
});
$('unitSeg').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  S.unit=b.dataset.unit;document.querySelectorAll('#unitSeg button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
  buildForm();update(true);
});
$('dec').addEventListener('change',()=>update());
$('form').addEventListener('input',()=>update());
$('form').addEventListener('change',e=>{
  const id=e.target.id;if(!id||!id.endsWith('_sys'))return;
  const k=id.slice(0,-4),ns=e.target.value;
  try{
    if(k==='VA'||k==='VB'){const o=keep[k],q=keep.VP,pc=toCart(q.sys,q.c),vc=vecToCart(o.sys,o.v,pc);keep[k]={sys:ns,v:vecFromCart(ns,vc,pc)}}
    else if(k==='VP'){const o=keep.VP;keep.VP={sys:ns,c:fromCart(ns,toCart(o.sys,o.c))}}
    else if(k==='vc'){const o=keep.vc,pc=toCart(o.sys,o.p),vc=vecToCart(o.sys,o.v,pc);keep.vc={sys:ns,v:vecFromCart(ns,vc,pc),p:fromCart(ns,pc)}}
    else{const o=keep[k];keep[k]={sys:ns,c:fromCart(ns,toCart(o.sys,o.c))}}
  }catch(_){}
  buildForm();update(true);
});

setOps();buildForm();update(true);


/* ---------- قوانين منظمة + حركات ---------- */
function formulaHTML(str){
  const esc=t=>t.replace(/&/g,'&amp;').replace(/</g,'&lt;');
  const split=t=>t.split(' , ').map(x=>x.trim()).filter(Boolean);
  const rows=[];let cur=null;
  str.split('\n').forEach(line=>{
    if(!line.trim()){cur=null;return}
    const m=line.match(/^(\S+ → \S+)\s{2,}(.+)$/);
    if(m){cur={tag:m[1],eqs:split(m[2])};rows.push(cur)}
    else if(/^\s{2,}/.test(line)&&cur){cur.eqs.push(...split(line))}
    else if(/[\u0600-\u06FF]/.test(line)){rows.push({note:line.trim()});cur=null}
    else{rows.push({eqs:[line.trim()]});cur=null}
  });
  return rows.map(r=>r.note?`<div class="fnote">${esc(r.note)}</div>`
    :r.tag?`<div class="frow"><span class="ftag">${esc(r.tag)}</span><div class="fcol">${r.eqs.map(e=>`<span class="feq">${esc(e)}</span>`).join('')}</div></div>`
    :`<div class="frow solo"><div class="fcol">${r.eqs.map(e=>`<span class="feq">${esc(e)}</span>`).join('')}</div></div>`).join('');
}
function isReduced(){return window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches}
function startAnim(){
  if(isReduced()){S.prog=1;draw();return}
  const t0=performance.now(),dur=750;S.prog=0;S.animId=(S.animId||0)+1;const id=S.animId;
  const step=now=>{
    if(id!==S.animId)return;
    const t=Math.max(0,Math.min(1,(now-t0)/dur));S.prog=1-Math.pow(1-t,3);draw();
    if(t<1)requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
S.auto=!isReduced();
$('autoBtn').setAttribute('aria-pressed',String(S.auto));
$('autoBtn').addEventListener('click',()=>{S.auto=!S.auto;$('autoBtn').setAttribute('aria-pressed',String(S.auto))});
(function spin(){
  if(S.auto&&S.view==='3d'&&!drag&&!document.hidden&&S.prog>=1){S.yaw+=0.0045;draw()}
  requestAnimationFrame(spin);
})();
if(window.matchMedia)matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>draw());