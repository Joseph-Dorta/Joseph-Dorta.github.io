import {renderLoadingScenes} from './road-loading-visuals.mjs';
import {numericScale,indexScale,percentScale} from './plot-scales.mjs';
const $ = id => document.getElementById(id);
const NS = 'http://www.w3.org/2000/svg';
const state = {data:null,prepared:null,fit:null,project:null,recover:null,compare:null,busy:false};
const num = (v,d=3) => Number(v).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
const pct = v => `${num(100*v,2)}%`;
const text = (id,value) => $(id).textContent=value;
const show = (id,yes=true) => $(id).hidden=!yes;
const rows = (id,items) => { $(id).replaceChildren(...items.map(cells=>{const r=document.createElement('tr'); cells.forEach(c=>{const t=document.createElement('td');t.textContent=c;r.append(t);});return r;})); };
const status = value => text('lab-status',value);
let worker,sequence=0,pending=new Map(),animation=null;
function call(action,payload={}) {
  if(!worker){worker=new Worker(new URL('./pca-worker.mjs',import.meta.url),{type:'module'});worker.onmessage=({data})=>{if(data.type==='progress'){status(data.message);return;} const p=pending.get(data.id);if(!p)return;pending.delete(data.id);data.error?p.reject(new Error(data.error)):p.resolve(data.result);};worker.onerror=()=>{for(const p of pending.values())p.reject(new Error('Python could not load. Check your connection and try again.'));pending.clear();worker.terminate();worker=null;};}
  return new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});worker.postMessage({id,action,payload});});
}
function selection(){return {k:Number($('component-count').value),index:Number($('survey-id').value)};}
function buttons(){
  const b=state.busy;
  for(const [id,ready] of Object.entries({'prepare-btn':!!state.data,'fit-btn':!!state.prepared,'project-btn':!!state.fit,'recover-btn':!!state.project,'compare-btn':!!state.recover,'export-btn':!!state.compare,'export-plot-btn':!!state.compare})) $(id).disabled=b||!ready;
  for(const id of ['scale-mode','survey-id','component-count'])$(id).disabled=b;
}
function clearFrom(stage){
  const order=['prepared','fit','project','recover','compare'],i=order.indexOf(stage);
  for(const k of order.slice(i))state[k]=null;
  for(const [key,id] of [['prepared','prepare-output'],['fit','fit-output'],['project','project-output'],['recover','recover-output'],['compare','compare-output']])show(id,!!state[key]);
  show('interpret-output',!!state.fit);show('interpret-await',!state.fit);
  if(i<=1)stopArt();buttons();
}
async function run(action,payload,render){
  if(state.busy)return;state.busy=true;buttons();status(`Running ${action==='fit'?'PCA':action} in Python…`);
  try{const result=await call(action,payload);state[action==='prepare'?'prepared':action]=result;render(result);status(`Completed ${action==='fit'?'PCA':action}. Results use full internal precision.`);}
  catch(e){status(`Calculation could not finish: ${e.message}`);}
  finally{state.busy=false;buttons();}
}
function options(id,items,selected=0){$(id).replaceChildren(...items.map((label,i)=>{const o=document.createElement('option');o.value=i;o.textContent=label;return o;}));$(id).value=selected;}
function record(){const j=Number($('record-id').value);text('record-caption',`${state.data.ids[j]}: one survey, 24 measurements`);rows('record-body',state.data.features.map((f,i)=>[i+1,f.label,num(state.data.rows[j][i]),f.unit]));}
function covariance(){
  const p=state.prepared;if(!p)return;const i=+$('matrix-i').value,j=+$('matrix-j').value,kind=$('matrix-kind').value,M=p[kind],f=state.data.features;
  const standardized=kind==='R'&&p.mode==='standardized';
  const meaning=i===j?`sample variance of ${f[i].label.toLowerCase()}`:`covariance of ${f[i].label.toLowerCase()} and ${f[j].label.toLowerCase()}`;
  text('covariance-reading',`${kind}[${i+1}, ${j+1}] = ${num(M[i][j],5)}: ${meaning}${standardized?' in standardized coordinates.':`. Units: ${f[i].unit} × ${f[j].unit}.`}`);
  const table=document.createElement('table'),caption=document.createElement('caption');caption.textContent=`First three measurements: ${kind}. Use the selectors to inspect any of its 24 × 24 entries.`;table.append(caption);
  const head=document.createElement('thead'),tr=document.createElement('tr');['Measurement',...f.slice(0,3).map(x=>x.label)].forEach(s=>{const th=document.createElement('th');th.textContent=s;tr.append(th);});head.append(tr);table.append(head);
  const body=document.createElement('tbody');for(let a=0;a<3;a++){const r=document.createElement('tr');[f[a].label,...M[a].slice(0,3).map(v=>num(v,5))].forEach(s=>{const td=document.createElement('td');td.textContent=s;r.append(td);});body.append(r);}table.append(body);$('covariance-table').replaceChildren(table);
}
function prepared(p){show('prepare-output');rows('summary-body',state.data.features.map((f,i)=>[f.label,num(p.mean[i]),num(p.sd[i]),f.unit]));covariance();
  text('scale-check',p.mode==='standardized'?`Check: all 24 standardized means are zero to rounding and each sample variance is 1. The covariance trace is ${num(p.R.reduce((a,r,i)=>a+r[i],0),3)}.`:'Centered-only comparison: deviations retain physical units. Their variances can differ widely. Return to standardized PCA for the worksheet.');
  text('selection-status','Next, calculate principal directions and variance.');
}
function el(tag,attrs={},content){const e=document.createElementNS(NS,tag);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,v));if(content!==undefined)e.textContent=content;return e;}
function add(svg,tag,attrs,content){const e=el(tag,attrs,content);if(tag==='text'&&attrs.fill)e.style.fill=attrs.fill;svg.append(e);return e;}
function frame(id,title,xlabel,ylabel,xb,yb,options={}){
  const svg=$(id);svg.replaceChildren();const W=Math.max(280,svg.clientWidth||620),H=options.oneDimensional?240:(W<440?365:(id==='original-svg'?470:370)),L=76,T=46,R=22,B=64;svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
  const x=options.xKind==='index'?indexScale(xb,W-L-R):numericScale(xb,W<440?3:5),y=options.yKind==='percent'?percentScale():numericScale(yb,4);
  svg.dataset.xAxisKind=x.kind;svg.dataset.yAxisKind=options.oneDimensional?'hidden':y.kind;
  const xp=v=>L+(v-x.domain[0])/(x.domain[1]-x.domain[0])*(W-L-R),yp=v=>H-B-(v-y.domain[0])/(y.domain[1]-y.domain[0])*(H-T-B),axisY=options.oneDimensional?yp(0):H-B;
  add(svg,'title',{},title);if(W>=500)add(svg,'text',{x:L,y:24,'font-weight':'bold'},title);
  if(!options.oneDimensional)for(const v of y.ticks){add(svg,'line',{x1:L,y1:yp(v),x2:W-R,y2:yp(v),stroke:'currentColor',opacity:'.13'});add(svg,'text',{x:L-10,y:yp(v)+4,'text-anchor':'end',class:'axis-tick-y','data-value':v},y.format(v));}
  for(const v of x.ticks){add(svg,'line',{x1:xp(v),y1:axisY,x2:xp(v),y2:axisY+5,stroke:'currentColor'});add(svg,'text',{x:xp(v),y:axisY+22,'text-anchor':'middle',class:'axis-tick-x','data-value':v},x.format(v));}
  add(svg,'path',{d:options.oneDimensional?`M${L} ${axisY}H${W-R}`:`M${L} ${T}V${H-B}H${W-R}`,fill:'none',stroke:'currentColor'});const xl=add(svg,'text',{x:(L+W-R)/2,y:options.oneDimensional?axisY+52:H-15,'text-anchor':'middle'},xlabel);if(xlabel.length*7>W-75){xl.setAttribute('textLength',W-75);xl.setAttribute('lengthAdjust','spacingAndGlyphs');}if(!options.oneDimensional){const yl=add(svg,'text',{transform:`translate(18 ${(T+H-B)/2}) rotate(-90)`,'text-anchor':'middle'},ylabel);if(ylabel.length*7>H-120){yl.setAttribute('textLength',H-120);yl.setAttribute('lengthAdjust','spacingAndGlyphs');}}
  return {svg,xp,yp,L,T,R,B,W,H};
}
function bounds(values){let lo=Math.min(...values),hi=Math.max(...values),pad=(hi-lo)*.08||1;return [lo-pad,hi+pad];}
function line(f,points,color,width=2){add(f.svg,'polyline',{points:points.map(([x,y])=>`${f.xp(x)},${f.yp(y)}`).join(' '),fill:'none',stroke:color,'stroke-width':width});}
function variance(){if(!state.fit)return;let target=Math.min(100,Math.max(1,+$('variance-target').value||95))/100;let k=state.fit.cumulative.findIndex(v=>v+1e-12>=target)+1;if(!k)k=24;text('variance-reading',`The first ${k} components meet a ${pct(target)} variance target. They retain ${pct(state.fit.cumulative[k-1])}. Now compare report size and recovered measurements.`);}
function fitted(f){show('fit-output');show('interpret-output');show('interpret-await',false);rows('variance-body',f.eigenvalues.map((v,i)=>[`PC${i+1}`,num(v,5),pct(f.fractions[i]),pct(f.cumulative[i])]));rows('loading-body',state.data.features.map((v,j)=>[v.label,...f.U[j].slice(0,3).map(x=>num(x,4))]));
  const scree=frame('scree-svg','Individual component variances','Component number','Variance',[1,24],[0,f.eigenvalues[0]*1.06],{xKind:'index'});line(scree,f.eigenvalues.map((v,i)=>[i+1,v]),'#218c99');
  f.eigenvalues.forEach((v,i)=>add(scree.svg,'circle',{cx:scree.xp(i+1),cy:scree.yp(v),r:3,fill:'#218c99'}));
  const cum=frame('cumulative-svg','Variance retained by first k components','Components retained, k','Total variance retained',[1,24],[0,100],{xKind:'index',yKind:'percent'});line(cum,f.cumulative.map((v,i)=>[i+1,Math.min(100,v*100)]),'#ae852d');
  add(cum.svg,'line',{x1:cum.xp(1),y1:cum.yp(95),x2:cum.xp(24),y2:cum.yp(95),stroke:'#ae852d','stroke-dasharray':'5 4'});add(cum.svg,'text',{x:cum.xp(16),y:cum.yp(95)-8},'95% reference');
  variance();art();text('selection-status','Select a survey and k, then calculate its scores.');
}
function road(id,x,title){
  const s=$(id);s.replaceChildren();add(s,'title',{},title);add(s,'rect',{width:520,height:330,fill:'#e9eddd'});
  for(let j=0;j<6;j++)add(s,'path',{d:`M-20 ${45+j*49} Q140 ${j*42-70} 270 ${j*42+25} T550 ${j*48+15}`,fill:'none',stroke:'#bac8af','stroke-width':1.5});
  const width=Math.min(150,Math.max(45,x[0]*16));
  add(s,'path',{d:`M${260-width/2} 310 Q${300-width/2} 180 ${210-width/2} 58 L${210+width/2} 58 Q${300+width/2} 180 ${260+width/2} 310Z`,fill:'#7c8078',stroke:'#f3e5b9','stroke-width':5});
  add(s,'path',{d:'M260 307 Q300 180 210 58',fill:'none',stroke:'#efe4c2','stroke-width':2,'stroke-dasharray':'13 10'});
  const rough=Math.min(30,Math.max(1,Math.round(x[6]*1.2)));for(let j=0;j<rough;j++){const yy=90+(j*47)%205,xx=239+Math.sin(j*4)*width*.22;add(s,'path',{d:`M${xx-5} ${yy}l7 -3 6 4`,stroke:'#414b48',fill:'none','stroke-width':2});}
  const water=Math.max(0,Math.min(21,x[12]*2));for(let j=0;j<3;j++)add(s,'ellipse',{cx:225+j*17,cy:140+j*41,rx:water,ry:water*.38,fill:'#6bacc5',opacity:'.8'});
  add(s,'path',{d:`M${270+width/2} 309 Q${310+width/2} 180 ${220+width/2} 60`,stroke:'#4b8d95','stroke-width':Math.max(2,Math.min(8,x[17]*.7)),fill:'none'});
  add(s,'rect',{x:12,y:12,width:496,height:32,rx:5,fill:'#f7f5e9'});add(s,'text',{x:24,y:34,fill:'#193d3b','font-weight':'bold'},title);
  add(s,'rect',{x:13,y:220,width:168,height:98,rx:7,fill:'#f7f5e9',stroke:'#aab79b'});add(s,'text',{x:24,y:242,fill:'#193d3b'},`Maximum grade ${num(x[1],1)}%`);
  add(s,'path',{d:`M30 295h120l-120 ${-Math.min(39,Math.max(3,x[1]*3))}Z`,fill:'#abbc94',stroke:'#567156'});
  add(s,'text',{x:322,y:265,fill:'#193d3b'},`Width ${num(x[0],2)} m`);add(s,'text',{x:322,y:286,fill:'#193d3b'},`Bridge ${num(x[2],1)} t`);add(s,'text',{x:322,y:307,fill:'#193d3b'},`Water ${num(x[12],1)} cm`);
}
function art(){if(!state.fit)return;const p=state.prepared,f=state.fit,i=+$('art-component').value,t=+$('art-position').value,a=t*Math.sqrt(f.eigenvalues[i]),x=p.mean.map((v,j)=>v+p.scale[j]*a*f.U[j][i]);
  text('art-position-value',`${num(t,2)} component standard deviations`);road('mean-road',p.mean,'Mean road profile');road('component-road',x,`PC${i+1}: ${num(t,2)} standard deviations`);
  text('art-caption',`Illustrative profile along PC${i+1}. The score along this direction is ${num(a,3)}; all other scores are zero.`);
  text('art-reading',p.mode==='standardized'?`PC${i+1} uses its loadings to move the 24 standardized measurements together. Its score here is t × √λ = ${num(t,2)} × ${num(Math.sqrt(f.eigenvalues[i]),3)} = ${num(a,3)}. Physical changes also depend on each feature’s standard deviation.`:'Centered-only comparison: this movement is in the original centered coordinates; the scale factor for recovery is 1. Physical units still differ between features.');
  rows('art-body',[0,1,2,6,12,17,18].map(j=>[state.data.features[j].label,num(f.U[j][i],4),num(p.mean[j]),num(x[j]),state.data.features[j].unit]));
  const gain=+$('visual-gain').value;text('visual-gain-value',`${num(gain,1)}× drawing emphasis`);
  renderLoadingScenes({features:state.data.features,mean:p.mean,sd:p.sd,values:x,loadings:f.U.map(r=>r[i]),component:i,t,gain,mode:p.mode});
}
function stopArt(){if(animation!==null)cancelAnimationFrame(animation);animation=null;text('art-play','Play the direction');}
function playArt(){if(animation!==null){stopArt();return;}if(matchMedia('(prefers-reduced-motion: reduce)').matches){text('art-caption','Reduced-motion preference is active. Use the position slider to explore a still profile.');return;}const start=performance.now();let last=0;text('art-play','Pause the direction');const tick=now=>{if(document.hidden){stopArt();return;}if(now-last>80){$('art-position').value=(2*Math.sin((now-start)/2500)).toFixed(2);art();last=now;}animation=requestAnimationFrame(tick);};animation=requestAnimationFrame(tick);}
function projected(p){show('project-output');text('score-reading',`${p.id} is represented by ${p.k} scores. These are its coordinates along the retained directions.`);rows('score-body',p.selected_scores.map((v,i)=>[`PC${i+1}`,num(v,5)]));
  const xs=p.scores[0],ys=p.k>1?p.scores[1]:xs.map(()=>0),f=frame('score-svg','Each point is one original survey','PC1 score',p.k>1?'PC2 score':'',bounds(xs),p.k>1?bounds(ys):[-1,1],{oneDimensional:p.k===1});
  xs.forEach((v,j)=>{const c=add(f.svg,'circle',{cx:f.xp(v),cy:f.yp(ys[j]),r:j===p.index?6:3,fill:j===p.index?'#db8939':'#218c99',opacity:j===p.index?1:.6});c.append(el('title',{},`${state.data.ids[j]}: ${num(v)}, ${num(ys[j])}`));});
  text('score-caption',p.k>1?`First two PCA coordinates of all 180 surveys. The larger orange point is ${p.id}; ${p.k} scores are retained.`:'Only PC1 is retained. Points are shown on a horizontal score axis.');text('selection-status','Scores are ready. Recover physical measurements next.');
}
function walkthrough(){if(!state.recover)return;const r=state.recover,p=state.prepared,f=state.fit,j=+$('walk-feature').value,feature=state.data.features[j];const box=$('walkthrough');box.replaceChildren();
  const block=(title,value)=>{const h=document.createElement('h4');h.textContent=title;const t=document.createElement('p');t.className='numeric-equation';t.textContent=value;box.append(h,t);};
  block(`1. Locate ${r.id} in the prepared coordinates`,p.mode==='standardized'?`${feature.label}: z = (${num(r.selected_original[j],5)} − ${num(p.mean[j],5)}) / ${num(p.sd[j],5)} = ${num(r.selected_standardized[j],5)}`:`${feature.label}: centered coordinate = ${num(r.selected_original[j],5)} − ${num(p.mean[j],5)} = ${num(r.selected_standardized[j],5)}`);
  block('2. Recover this coordinate from its loadings and scores',`Recovered coordinate = ${r.selected_reconstructed.length&&r.k>6?'sum of '+r.k+' loading × score terms':r.k+' loading × score terms'} = ${num(r.selected_standardized_recovered[j],5)}`);
  const d=document.createElement('details'),sum=document.createElement('summary');sum.textContent='See each loading × score contribution';d.append(sum);const list=document.createElement('ol');for(let i=0;i<r.k;i++){const li=document.createElement('li');li.textContent=`PC${i+1}: ${num(f.U[j][i],5)} × ${num(state.project.selected_scores[i],5)} = ${num(f.U[j][i]*state.project.selected_scores[i],5)}; in original units: ${num(r.contributions[j][i],5)} ${feature.unit}.`;list.append(li);}d.append(list);box.append(d);
  block('3. Restore the physical scale and mean',`${num(p.mean[j],5)} + ${num(p.scale[j],5)} × ${num(r.selected_standardized_recovered[j],5)} = ${num(r.selected_reconstructed[j],5)} ${feature.unit}`);
  const note=document.createElement('p');note.textContent=`Measured: ${num(r.selected_original[j],5)} ${feature.unit}. Absolute recovery error: ${num(r.absolute_errors[j],5)} ${feature.unit}. The calculation uses the unrounded arrays.`;box.append(note);
}
function recovered(r){show('recover-output');walkthrough();rows('recovery-body',state.data.features.map((f,j)=>[f.label,num(r.selected_original[j],4),num(r.selected_reconstructed[j],4),num(r.absolute_errors[j],4),f.unit]));
  // Standard deviation units allow all physical measurements to share this plot.
  const p=state.prepared,orig=r.selected_original.map((v,j)=>(v-p.mean[j])/p.sd[j]),rec=r.selected_reconstructed.map((v,j)=>(v-p.mean[j])/p.sd[j]);const f=frame('profile-svg',`${r.id}: original and recovered measurement profile`,'Measurement number','Standardized deviation',[1,24],bounds([...orig,...rec]),{xKind:'index'});line(f,orig.map((v,j)=>[j+1,v]),'#8e65bc',3);line(f,rec.map((v,j)=>[j+1,v]),'#d17b2b',2);orig.forEach((v,j)=>add(f.svg,'circle',{cx:f.xp(j+1),cy:f.yp(v),r:3,fill:'#8e65bc'}));rec.forEach((v,j)=>add(f.svg,'rect',{x:f.xp(j+1)-2.5,y:f.yp(v)-2.5,width:5,height:5,fill:'#d17b2b'}));add(f.svg,'text',{x:78,y:65,fill:'#8e65bc'},'Original');add(f.svg,'text',{x:178,y:65,fill:'#d17b2b'},`Recovered, k=${r.k}`);text('selection-status','Recovery is ready. Compare component counts next.');
}
function practiceCheck(c){return {accuracy:c.width_error_T033<=.04+1e-12,variance:c.variance>=.95-1e-12,size:c.values<=6};}
function practiceSummary(c){if(state.prepared.mode!=='standardized')return 'Use standardized PCA for the PSL check';const tests=practiceCheck(c),failed=[];if(!tests.accuracy)failed.push('width error');if(!tests.variance)failed.push('95% variance');if(!tests.size)failed.push('six-score limit');return failed.length?`Fails: ${failed.join(', ')}`:'Meets all three';}
function compared(c){show('compare-output');rows('comparison-body',c.cases.map(r=>[r.k,pct(r.variance),r.values,r.multiplies,num(r.width_T033,5),num(r.width_error_T033,5),practiceSummary(r)]));comparison();}
function comparison(){if(!state.compare)return;const c=state.compare.cases.find(x=>x.k===+$('compare-k').value),a=+$('plot-x').value,b=+$('plot-y').value,features=state.data.features,xs=state.data.rows.map(r=>r[a]),ys=state.data.rows.map(r=>r[b]),rx=c.reconstructed[a],ry=c.reconstructed[b],j=selection().index;
  text('practice-reading',state.prepared.mode==='standardized'?`T033 practice check with k=${c.k}: width error ${num(c.width_error_T033,5)} m against 0.04 m; standardized variance ${pct(c.variance)} against 95%; ${c.values} scores against a maximum of six. ${practiceSummary(c)}. This check concerns the one width specified in the PSL.`:'The PSL practice requirements use standardized PCA. Select standardized PCA and repeat the calculation stages to apply the check.');
  const allX=[...xs,...state.compare.cases.flatMap(caseData=>caseData.reconstructed[a])],allY=[...ys,...state.compare.cases.flatMap(caseData=>caseData.reconstructed[b])];
  const f=frame('original-svg',`Original surveys and ${c.k}-component recovery`,`${features[a].label} (${features[a].unit})`,`${features[b].label} (${features[b].unit})`,bounds(allX),bounds(allY));
  xs.forEach((x,i)=>{const circle=add(f.svg,'circle',{cx:f.xp(x),cy:f.yp(ys[i]),r:i===j?6:3.1,fill:'#8e65bc',opacity:.65});circle.append(el('title',{},`${state.data.ids[i]} measured: ${num(x)}, ${num(ys[i])}`));const px=f.xp(rx[i]),py=f.yp(ry[i]);const cross=add(f.svg,'path',{d:`M${px-3} ${py-3}l6 6m0 -6l-6 6`,stroke:'#d17b2b','stroke-width':1.8,fill:'none'});cross.append(el('title',{},`${state.data.ids[i]} recovered: ${num(rx[i])}, ${num(ry[i])}`));});
  add(f.svg,'line',{x1:f.xp(xs[j]),y1:f.yp(ys[j]),x2:f.xp(rx[j]),y2:f.yp(ry[j]),stroke:'currentColor','stroke-width':2});add(f.svg,'text',{x:80,y:66,fill:'#8e65bc'},'● Original');add(f.svg,'text',{x:204,y:66,fill:'#d17b2b'},'× Recovered');
  text('original-caption',`All 180 original surveys and their reconstructions share these axes. Axis limits stay fixed when switching component counts for this measurement pair. The connecting line highlights ${state.data.ids[j]}. With k=24, the marks coincide to numerical precision.`);
  text('comparison-reading',`${c.k} components retain ${pct(c.variance)} of ${state.prepared.mode==='standardized'?'standardized':'centered-data'} variance. For ${state.data.ids[j]}, ${features[a].label.toLowerCase()} is ${num(xs[j],4)} measured and ${num(rx[j],4)} recovered ${features[a].unit}; ${features[b].label.toLowerCase()} is ${num(ys[j],4)} measured and ${num(ry[j],4)} recovered ${features[b].unit}.`);
}
function download(name,content,type){const url=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$('prepare-btn').onclick=()=>{clearFrom('prepared');run('prepare',{mode:$('scale-mode').value},prepared);};
$('fit-btn').onclick=()=>{clearFrom('fit');run('fit',{},fitted);};
$('project-btn').onclick=()=>{clearFrom('project');run('project',selection(),projected);};
$('recover-btn').onclick=()=>{clearFrom('recover');run('recover',selection(),recovered);};
$('compare-btn').onclick=()=>{clearFrom('compare');run('compare',{},compared);};
$('scale-mode').onchange=()=>{clearFrom('prepared');status('Representation changed. Recalculate preparation and the following steps.');text('selection-status','Prepare the chosen representation first.');};
for(const id of ['survey-id','component-count'])$(id).oninput=()=>{text('component-count-value',`${selection().k} components`);clearFrom('project');text('selection-status','Selection changed. Calculate scores and recovery for this selection.');status('Survey or component count changed. Dependent results have been cleared.');};
for(const id of ['matrix-kind','matrix-i','matrix-j'])$(id).onchange=covariance;
$('variance-target').oninput=variance;
$('record-id').onchange=record;
for(const id of ['art-component','art-position'])$(id).oninput=()=>{stopArt();art();};
$('visual-gain').oninput=()=>{stopArt();art();};
document.querySelectorAll('[data-art-preset]').forEach(button=>{button.onclick=()=>{stopArt();const [component,position]=button.dataset.artPreset.split(',');$('art-component').value=component;$('art-position').value=position;art();};});
$('art-play').onclick=playArt;$('art-reset').onclick=()=>{stopArt();$('art-position').value=0;art();};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopArt();});
$('walk-feature').onchange=walkthrough;
for(const id of ['compare-k','plot-x','plot-y'])$(id).onchange=comparison;
$('export-btn').onclick=async()=>{state.busy=true;buttons();try{const evidence=await call('export');evidence.recorded_at=new Date().toISOString();evidence.student_observation=$('own-note').value;evidence.feature_dictionary=state.data.features;download(`MA371_Project2_${state.fit.model_id}.json`,JSON.stringify(evidence,null,2),'application/json');status('Completed evidence downloaded. Retain this file with your worksheet.');}catch(e){status(e.message);}finally{state.busy=false;buttons();}};
$('export-plot-btn').onclick=()=>{const svg=$('original-svg').cloneNode(true);svg.setAttribute('xmlns',NS);svg.style.background='#fff';svg.style.color='#19323f';svg.querySelectorAll('text').forEach(t=>{t.style.fontFamily='Arial, sans-serif';t.style.fontSize='14px';if(!t.getAttribute('fill'))t.setAttribute('fill','#19323f');});download('MA371_Project2_comparison.svg',new XMLSerializer().serializeToString(svg),'image/svg+xml');};
async function init(){try{const r=await fetch('data/roads.json');if(!r.ok)throw new Error('Dataset download failed.');state.data=await r.json();options('record-id',state.data.ids,32);options('survey-id',state.data.ids,32);for(const id of ['matrix-i','matrix-j','walk-feature','plot-x','plot-y'])options(id,state.data.features.map(f=>f.label),id==='matrix-j'||id==='plot-y'?1:0);record();buttons();status('Dataset ready: 180 surveys × 24 features. Begin with means, covariance, and scales.');}catch(e){status(`Could not load the dataset: ${e.message} Reload the page to retry.`);}}
init();
let resizeTimer;window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(state.fit)fitted(state.fit);if(state.project)projected(state.project);if(state.recover)recovered(state.recover);if(state.compare)compared(state.compare);},200);});
