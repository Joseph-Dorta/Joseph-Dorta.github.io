let runtime;
let queue=Promise.resolve();
async function initialize(){
  self.postMessage({type:'progress',message:'Loading Python and NumPy. The first calculation may take a moment.'});
  const {loadPyodide}=await import('https://cdn.jsdelivr.net/pyodide/v314.0.8/full/pyodide.mjs');
  const py=await loadPyodide({indexURL:'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/'});
  await py.loadPackage('numpy');
  const responses=await Promise.all(['pca_model.py','data/road_surveys.csv'].map(p=>fetch(new URL(p,import.meta.url))));
  if(responses.some(r=>!r.ok))throw new Error('A laboratory source file could not be loaded.');
  const [source,csv]=await Promise.all(responses.map(r=>r.text()));
  await py.runPythonAsync(source);py.globals.set('source_csv',csv);
  await py.runPythonAsync('initialize(source_csv)');
  return py;
}
async function handle({id,action,payload}){
  try{
    if(!runtime)runtime=initialize().catch(e=>{runtime=null;throw e;});
    const py=await runtime;
    py.globals.set('web_action',action);py.globals.set('web_payload',JSON.stringify(payload||{}));
    const result=await py.runPythonAsync('web_dispatch(web_action, web_payload)');
    self.postMessage({id,result:JSON.parse(result)});
  }catch(error){self.postMessage({id,error:(error.message||String(error)).split('\n').filter(Boolean).at(-1)});}
}
self.onmessage=({data})=>{queue=queue.then(()=>handle(data));};
