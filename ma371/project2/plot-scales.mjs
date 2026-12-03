// Explicit scale types keep component/measurement indices discrete.
function decimalPlaces(step){for(let d=0;d<=8;d++){const scaled=step*10**d;if(Math.abs(scaled-Math.round(scaled))<1e-7)return d;}return 8;}
function formatter(step,domain){
  const scientific=step<1e-4||Math.max(...domain.map(Math.abs))>=1e7;
  const digits=decimalPlaces(step);
  const scientificDigits=Math.max(1,Math.ceil(Math.log10(Math.max(...domain.map(Math.abs))/step)));
  return value=>{const x=Math.abs(value)<step*1e-9?0:value;if(scientific)return x===0?'0':x.toExponential(scientificDigits).replace('e+','e');return x.toLocaleString('en-US',{minimumFractionDigits:digits,maximumFractionDigits:digits});};
}
export function numericScale(input,intervals=4){
  let [lo,hi]=input;if(!Number.isFinite(lo)||!Number.isFinite(hi))throw new Error('Finite plot limits are required.');
  if(hi<lo)[lo,hi]=[hi,lo];if(hi===lo){const pad=Math.abs(lo)*.1||1;lo-=pad;hi+=pad;}
  const raw=(hi-lo)/Math.max(2,intervals),power=10**Math.floor(Math.log10(raw));
  const multiple=[1,2,2.5,5,10].reduce((best,v)=>Math.abs(Math.log(v*power/raw))<Math.abs(Math.log(best*power/raw))?v:best,1);
  const step=multiple*power;
  const first=Math.floor(lo/step+1e-10),last=Math.ceil(hi/step-1e-10);
  const domain=[first*step,last*step],ticks=[];
  for(let i=first;i<=last;i++)ticks.push(Number((i*step).toPrecision(12)));
  return {kind:'continuous',domain,ticks,format:formatter(step,domain)};
}
export function indexScale(input,pixels=500){
  const lo=Math.ceil(input[0]),hi=Math.floor(input[1]);if(hi<lo)throw new Error('An index axis needs whole-number bounds.');
  if(hi===lo)return {kind:'index',domain:[lo-.5,hi+.5],ticks:[lo],format:String};
  const maxIntervals=Math.max(2,Math.floor(pixels/34)),raw=Math.ceil((hi-lo)/maxIntervals);
  const step=[1,2,3,4,5,6,8,10,12,15,20,25,50,100].find(v=>v>=raw)||raw;
  let ticks=[lo];for(let n=Math.ceil(lo/step)*step;n<hi;n+=step)if(n>lo)ticks.push(n);ticks.push(hi);
  // Endpoints remain visible without crowding a neighboring interior tick.
  if(ticks.length>2&&ticks[1]-lo<step*.65)ticks.splice(1,1);
  if(ticks.length>2&&hi-ticks.at(-2)<step*.65)ticks.splice(-2,1);
  return {kind:'index',domain:[lo,hi],ticks,format:v=>String(v)};
}
export function percentScale(){return {kind:'percent',domain:[0,100],ticks:[0,25,50,75,100],format:v=>`${v}%`};}
