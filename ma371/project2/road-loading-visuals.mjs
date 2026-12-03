// Symbolic teaching scenes. Geometry is amplified; reported PCA values stay exact.
const NS='http://www.w3.org/2000/svg';
const ink='#1c3b42',teal='#147f86',gold='#b38222',land='#dde6cf',sky='#edf3ee',water='#4c9fcb';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const fmt=(x,d=2)=>Number(x).toFixed(d);
function node(tag,attrs={},content){const e=document.createElementNS(NS,tag);for(const [k,v]of Object.entries(attrs))e.setAttribute(k,v);if(content!==undefined)e.textContent=content;return e;}
function draw(s,tag,attrs={},content){const e=node(tag,attrs,content);if(tag==='text'){e.style.fill=attrs.fill||ink;e.style.fontFamily='system-ui,sans-serif';e.style.fontSize='22px';}s.append(e);return e;}
function start(id,title){const s=document.getElementById(id);s.replaceChildren();draw(s,'title',{},title);draw(s,'rect',{width:480,height:300,fill:sky});return s;}
function truck(s,x,y,angle=0,scale=1){const g=draw(s,'g',{transform:`translate(${x} ${y}) rotate(${angle}) scale(${scale})`});draw(g,'rect',{x:-45,y:-31,width:61,height:23,rx:3,fill:'#687452',stroke:'#354734','stroke-width':2});draw(g,'path',{d:'M16 -26h20l11 12v8H16Z',fill:'#75825a',stroke:'#354734','stroke-width':2});draw(g,'path',{d:'M21 -23h12l8 9H21Z',fill:'#abd1d0'});for(const xx of [-31,-6,32]){draw(g,'circle',{cx:xx,cy:-4,r:9,fill:'#263c39'});draw(g,'circle',{cx:xx,cy:-4,r:4,fill:'#bcc2ad'});}return g;}
function label(s,x,y,value,attrs={}){return draw(s,'text',{x,y,fill:ink,...attrs},value);}
function caption(id,feature,j,ctx,extra=''){
  const d=ctx.values[j]-ctx.mean[j],u=ctx.loadings[j];
  const unit=ctx.features[j].unit,deltaUnit=unit==='%'?'percentage points':unit;
  document.getElementById(id).textContent=`${feature}: ${fmt(ctx.values[j])} ${unit}; mean ${fmt(ctx.mean[j])} ${unit}. PC${ctx.component+1} loading ${u>=0?'+':''}${fmt(u,3)}; change from mean ${d>=0?'+':''}${fmt(d)} ${deltaUnit}. ${extra}`;
}
export function renderLoadingScenes(ctx){
  const q=j=>(ctx.values[j]-ctx.mean[j])/ctx.sd[j],gain=ctx.gain;
  // Plan view: same vehicle silhouette, current road edges versus mean edges.
  let s=start('road-width-svg','Plan-view road width with mean reference');
  draw(s,'rect',{x:0,y:0,width:480,height:300,fill:land});
  for(let i=0;i<8;i++){const xx=25+(i%2)*420,yy=28+Math.floor(i/2)*70;draw(s,'circle',{cx:xx,cy:yy,r:23,fill:'#a8bea0'});draw(s,'circle',{cx:xx-5,cy:yy-6,r:15,fill:'#91ac89'});}
  const width=clamp(172+q(0)*gain*28,64,340),left=240-width/2,right=240+width/2;
  draw(s,'rect',{x:left,y:0,width,height:300,fill:'#6f817c'});
  for(const x of [154,326])draw(s,'line',{x1:x,y1:0,x2:x,y2:300,stroke:gold,'stroke-width':4,'stroke-dasharray':'11 8'});
  for(const x of [left,right])draw(s,'line',{x1:x,y1:0,x2:x,y2:300,stroke:teal,'stroke-width':6});
  draw(s,'line',{x1:240,y1:0,x2:240,y2:300,stroke:'#f3eac8','stroke-width':3,'stroke-dasharray':'18 14'});
  truck(s,240,172,90,1.2);
  draw(s,'path',{d:`M${left+6} 42H${right-6}m-${width-12} -8v16m${width-12} -16v16`,fill:'none',stroke:'#fff7d9','stroke-width':3});
  draw(s,'rect',{x:118,y:246,width:244,height:39,rx:5,fill:'#f9f6e8'});label(s,240,273,`${fmt(ctx.values[0])} m usable width`,{'text-anchor':'middle'});
  caption('road-width-caption','Usable width',0,ctx,'Road-edge movement is exaggerated; vehicle size is a fixed visual reference.');
  // Side view: exaggerated slope plus the physical definition of percent grade.
  s=start('road-grade-svg','Side-view slope with mean reference');
  const rise=clamp(67+q(1)*gain*25,12,164),x1=52,x2=428,base=249,top=base-rise;
  for(let i=0;i<3;i++)draw(s,'path',{d:`M${-45+i*175} 220l100 -105 110 105Z`,fill:'#c6d5bd',opacity:.7});
  draw(s,'path',{d:`M${x1} ${base}L${x2} ${top}V300H0V${base+28}Z`,fill:'#b1c29a'});
  draw(s,'line',{x1,y1:base,x2,y2:base-67,stroke:gold,'stroke-width':4,'stroke-dasharray':'11 8'});
  draw(s,'line',{x1,y1:base,x2,y2:top,stroke:'#6b7971','stroke-width':17});
  draw(s,'line',{x1,y1:base-5,x2,y2:top-5,stroke:teal,'stroke-width':4});
  const angle=-Math.atan2(rise,x2-x1)*180/Math.PI;truck(s,245,base-rise*(245-x1)/(x2-x1)-5,angle,1.05);
  draw(s,'path',{d:`M${x1} ${base+10}H${x2}V${top}`,fill:'none',stroke:'#557866','stroke-width':2,'stroke-dasharray':'5 4'});
  draw(s,'rect',{x:20,y:14,width:440,height:69,rx:6,fill:'#f9f6e8'});label(s,38,43,`${fmt(ctx.values[1])}% maximum grade`,{'font-weight':'bold'});label(s,38,69,`${fmt(ctx.values[1])} m rise per 100 m horizontal`);
  caption('road-grade-caption','Maximum grade',1,ctx,'The drawing angle is exaggerated; the stated rise/run uses the calculated percentage.');
  // Rated capacity: artistic girders plus a gauge on a fixed physical scale.
  s=start('road-bridge-svg','Illustrative bridge and rated capacity');
  draw(s,'path',{d:'M0 208Q80 170 130 212T290 218T480 193V300H0Z',fill:'#94c7d7'});
  for(let j=0;j<3;j++)draw(s,'path',{d:`M${j*160} 263q44 -14 95 0`,stroke:'#dbf0eb','stroke-width':3,fill:'none'});
  draw(s,'path',{d:'M0 141H78v159H0Zm402 0h78v159h-78Z',fill:'#b3c29c'});
  const thick=clamp(13+q(2)*gain*4,5,36);
  draw(s,'rect',{x:64,y:146,width:352,height:thick,fill:teal});
  for(let j=0;j<6;j++)draw(s,'path',{d:`M${70+j*56} 146l28 42 28 -42`,stroke:'#3c7775','stroke-width':clamp(5+q(2)*gain,2,12),fill:'none'});
  draw(s,'path',{d:'M66 124v-19h348v19M66 124h348',stroke:'#405a55','stroke-width':5,fill:'none'});
  truck(s,237,145,0,1.12);
  draw(s,'rect',{x:130,y:14,width:220,height:55,rx:8,fill:'#f9f6e8',stroke:teal,'stroke-width':3});label(s,240,49,`${fmt(ctx.values[2],1)} t rated load`,{'text-anchor':'middle','font-weight':'bold'});
  const gauge=v=>54+(clamp(v,20,90)-20)/70*372;
  draw(s,'rect',{x:54,y:240,width:372,height:18,rx:4,fill:'#eaf0e8'});draw(s,'rect',{x:54,y:240,width:gauge(ctx.values[2])-54,height:18,rx:4,fill:teal});
  draw(s,'line',{x1:gauge(ctx.mean[2]),y1:232,x2:gauge(ctx.mean[2]),y2:268,stroke:gold,'stroke-width':4,'stroke-dasharray':'5 3'});
  label(s,54,287,'20 t');label(s,426,287,'90 t',{'text-anchor':'end'});label(s,240,287,'Fixed gauge scale',{'text-anchor':'middle'});
  caption('road-bridge-caption','Bridge capacity',2,ctx,'Girder thickness is an artistic cue. The gauge uses actual tonnes; the illustration is not a structural analysis.');
  // Drainage and surface: roughness marks, puddles, and an adjacent ditch.
  s=start('road-water-svg','Surface roughness, standing water, and drainage');
  draw(s,'rect',{width:480,height:300,fill:land});
  draw(s,'path',{d:'M25 16L374 46l30 237L10 253Z',fill:'#8e9383',stroke:'#b7bba8','stroke-width':5});
  const rough=clamp(Math.round(15+q(6)*gain*5),2,40),waterSize=clamp(19+q(12)*gain*6,2,56);
  for(let j=0;j<rough;j++){const x=38+(j*73)%300,y=90+(j*47)%150;draw(s,'path',{d:`M${x} ${y}l9 -5 11 7 -5 4`,stroke:'#455b50','stroke-width':3,fill:'none'});}
  for(let j=0;j<3;j++){const x=85+j*98,y=120+j*37;draw(s,'ellipse',{cx:x,cy:y,rx:19,ry:8,stroke:gold,'stroke-dasharray':'5 3','stroke-width':2,fill:'none'});draw(s,'ellipse',{cx:x,cy:y,rx:waterSize,ry:waterSize*.42,fill:water,opacity:.8});draw(s,'path',{d:`M${x-waterSize*.5} ${y}q${waterSize*.4} -5 ${waterSize} 0`,fill:'none',stroke:'#ceebeb','stroke-width':2});}
  const drainage=clamp(10+q(17)*gain*3,3,28);
  draw(s,'path',{d:'M432 39q-25 95 12 225',stroke:'#738c68','stroke-width':39,fill:'none'});draw(s,'path',{d:'M432 39q-25 95 12 225',stroke:'#a5d6d9','stroke-width':drainage,fill:'none'});
  const blocks=clamp(Math.round(5-q(17)*gain*2),0,12);for(let j=0;j<blocks;j++)draw(s,'ellipse',{cx:425+(j%2)*8,cy:70+j*15,rx:9,ry:6,fill:'#6b7357'});
  draw(s,'rect',{x:18,y:13,width:380,height:39,rx:5,fill:'#f9f6e8'});label(s,32,40,`Standing water ${fmt(ctx.values[12],1)} cm`);
  caption('road-water-caption','Standing-water depth',12,ctx,`Surface roughness ${fmt(ctx.values[6])} (mean ${fmt(ctx.mean[6])}); drainage quality ${fmt(ctx.values[17])} (mean ${fmt(ctx.mean[17])}, higher is better). Puddles, texture, and ditch changes are exaggerated.`);
}
