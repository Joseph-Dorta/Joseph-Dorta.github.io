const db=supabase.createClient('https://albasubahynsaidjfdee.supabase.co','sb_publishable_ifO7htb_AH3wg9YeI63Flw_idMcXVh_');
const $=s=>document.querySelector(s), status=$('#status'), content=$('#content');
let state,uid,view=new URLSearchParams(location.search).get('view')||'home',busy=false,refreshing=false,images=new Map(),lastRender='';
const names={sweater:'Ugly Sweater Competition',dessert:'Dessert Competition'};
function node(tag,text,cls){let n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n}
function button(text,fn){let b=node('button',text);b.type='button';b.onclick=fn;return b}
async function rpc(name,args={}){let {data,error}=await db.rpc('supper_'+name,args);if(error)throw Error(error.message);return data}
function error(e){status.textContent=e.message||String(e)}
async function login(code){let {data,error}=await db.auth.getSession();if(error)throw error;if(!data.session){let r=await db.auth.signInAnonymously();if(r.error)throw r.error;data=r.data}uid=data.session.user.id;if(code&&!await rpc('join',{code}))throw Error('Invalid or expired invitation');await refresh();$('#join').hidden=true;$('#event').hidden=false}
$('#join').onsubmit=async e=>{e.preventDefault();try{await login($('#code').value.trim());$('#code').value='';status.textContent=''}catch(e){error(e)}};
async function refresh(){if(refreshing)return;refreshing=true;try{let next=await rpc('state');state=next;let key=JSON.stringify([view,next]);if(key!==lastRender&&!(view==='enter'&&content.querySelector('form'))){lastRender=key;render()}status.textContent=''}finally{refreshing=false}}
function go(v){view=v;lastRender='';render()}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>go(b.dataset.view));
async function photo(img,path){try{let cached=images.get(path);if(!cached||cached.until<Date.now()){let {data,error}=await db.storage.from('supper-photos').createSignedUrl(path,3600);if(error)throw error;cached={url:data.signedUrl,until:Date.now()+3300000};images.set(path,cached)}img.src=cached.url}catch(e){img.alt='Photo unavailable'}}
function artwork(compact=false){let figure=node('figure',null,'event-artwork'+(compact?' compact':'')),im=node('img');figure.hidden=true;im.alt='Renaissance-inspired Christmas banquet of mathematics faculty at snowy West Point';im.width=1650;im.height=929;im.onload=()=>{figure.hidden=false};im.onerror=()=>{figure.hidden=true};figure.append(im);let caption=node('figcaption','The Last (Math) Supper · An imagined feast, MMXXVI');figure.append(caption);photo(im,'event-artwork.jpg');im.onclick=()=>{if(im.complete&&im.naturalWidth){$('#lightbox img').src=im.src;$('#lightbox').showModal()}};return figure}
function card(e,rank=null){let c=node('article',null,'entry'),im=node('img');im.alt=e.title;im.loading='lazy';photo(im,e.photo);im.onclick=()=>{if(im.src){$('#lightbox img').src=im.src;$('#lightbox').showModal()}};c.append(im);let info=node('div',null,'info');if(rank!==null)info.append(node('div','#'+rank+' · '+e.votes+' votes','rank'));info.append(node('h3',e.title),node('div',e.name));if(rank===null){let b=button(e.own?'Your entry':e.voted?'✓ Your vote':'Vote',async()=>{if(busy)return;busy=true;b.disabled=true;try{await rpc('vote',{target:e.id});await refresh()}catch(e){error(e)}finally{busy=false;b.disabled=false}});b.disabled=e.own||!state.open;if(e.voted)b.className='selected';info.append(b)}c.append(info);return c}
function rankings(cat){let section=node('section');section.append(node('h2',names[cat]));if(!state.visible&&!state.host){section.append(node('p','Standings are hidden until the reveal.'));return section}let list=state.entries.filter(e=>e.category===cat).sort((a,b)=>b.votes-a.votes||a.id.localeCompare(b.id));if(!list.length){section.append(node('p','Awaiting entries.'));return section}let rank=i=>1+list.filter(e=>e.votes>list[i].votes).length;let top=node('div',null,'podium');for(let i of [1,0,2])if(list[i])top.append(card(list[i],rank(i)));section.append(top);let rest=node('div',null,'grid');list.slice(3).forEach((e,i)=>rest.append(card(e,rank(i+3))));section.append(rest);return section}
function render(){if(!state)return;content.replaceChildren();document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('selected',b.dataset.view===view));if(view==='home'){content.append(artwork(),node('h2','Welcome, mathematicians!'));let g=node('div',null,'grid home');for(let [v,t] of [['sweater','♧ Ugly Sweaters'],['dessert','♨ Desserts'],['enter','＋ Submit an Entry'],['rank','♛ Live Leaderboard']])g.append(button(t,()=>go(v)));content.append(g);if(state.host)content.append(button('Host controls',()=>go('admin')));return}
if(view==='rank'||view==='tv'){content.append(artwork(state.entries.length>0),node('h2',state.open?'The Hall of Fame · Live standings':'The Hall of Fame · Final results'));let g=node('div',null,'tv');g.append(rankings('sweater'),rankings('dessert'));content.append(g);if(view==='rank')content.append(button('Television mode',()=>{go('tv');document.documentElement.requestFullscreen?.().catch(()=>{})}));return}
if(view==='admin'){if(!state.host){content.append(node('p','Host invitation required.'));return}content.append(node('h2','Host controls'));let download=button('Download all competition photos (ZIP)',()=>exportPhotos(download));download.disabled=!state.entries.length||exportingPhotos;content.append(download);for(let [key,label] of [['open','Voting'],['submissions','Submissions'],['visible','Public rankings']])content.append(button(label+': '+(state[key]?'ON':'OFF'),async()=>{let n={...state,[key]:!state[key]};try{await rpc('control',{voting:n.open,uploads:n.submissions,rankings:n.visible});await refresh()}catch(e){error(e)}}));for(let e of state.entries){let r=node('p',e.name+' — '+e.title+' ');r.append(button('Remove',async()=>{if(!confirm('Remove this entry and its votes?'))return;try{await rpc('remove',{target:e.id});await db.storage.from('supper-photos').remove([e.photo]);await refresh()}catch(e){error(e)}}));content.append(r)}return}
if(view==='enter'){if(!state.submissions){content.append(node('p','Submissions closed.'));return}let f=node('form');f.innerHTML='<h2>Enter the competition</h2><label>Competition<select name="category"><option value="sweater">Ugly sweater</option><option value="dessert">Dessert</option></select></label><label>Your name<input name="person" required maxlength="80"></label><label>Entry title<input name="title" required maxlength="100"></label><label>Photograph<input name="photo" type="file" accept="image/*" required></label><label><span><input style="width:auto" type="checkbox" required> I agree to share this photograph with dinner guests.</span></label><button>Submit entry</button>';content.append(f);f.onsubmit=async ev=>{ev.preventDefault();if(busy)return;busy=true;let b=f.querySelector('button');b.disabled=true;b.textContent='Uploading…';let path;try{let fd=new FormData(f),cat=fd.get('category'),blob=await compress(fd.get('photo'));path=uid+'/'+crypto.randomUUID()+'.jpg';let {error}=await db.storage.from('supper-photos').upload(path,blob,{contentType:'image/jpeg'});if(error)throw error;try{await rpc('submit',{cat,person:fd.get('person'),label:fd.get('title'),path})}catch(e){await db.storage.from('supper-photos').remove([path]);throw e}go(cat);await refresh();status.textContent='Entry submitted!'}catch(e){error(e)}finally{busy=false;b.disabled=false;b.textContent='Submit entry'}};return}
if(names[view]){content.append(node('h2',names[view]),node('p',state.open?'Choose one favorite. You may change your vote.':'Voting closed.'));let g=node('div',null,'grid');let entries=state.entries.filter(e=>e.category===view);entries.sort((a,b)=>a.id.localeCompare(b.id));entries.forEach(e=>g.append(card(e)));if(!entries.length)g.append(node('p','No entries yet. Be the first!'));content.append(g)}}

let exportingPhotos=false;
function zipArchive(files){
  const encoder=new TextEncoder(), parts=[], central=[];
  const table=Uint32Array.from({length:256},(_,i)=>{let x=i;for(let j=0;j<8;j++)x=(x>>>1)^((x&1)?0xedb88320:0);return x>>>0});
  const crc32=bytes=>{let crc=0xffffffff;for(const b of bytes)crc=(crc>>>8)^table[(crc^b)&255];return (crc^0xffffffff)>>>0};
  const header=n=>{const b=new Uint8Array(n),v=new DataView(b.buffer);return {b,u16:(p,x)=>v.setUint16(p,x,true),u32:(p,x)=>v.setUint32(p,x,true)}};
  let offset=0,centralSize=0;
  for(const file of files){
    const name=encoder.encode(file.name),bytes=file.bytes,crc=crc32(bytes);
    const l=header(30);l.u32(0,0x04034b50);l.u16(4,20);l.u16(6,0x800);l.u16(12,33);l.u32(14,crc);l.u32(18,bytes.length);l.u32(22,bytes.length);l.u16(26,name.length);
    const c=header(46);c.u32(0,0x02014b50);c.u16(4,20);c.u16(6,20);c.u16(8,0x800);c.u16(14,33);c.u32(16,crc);c.u32(20,bytes.length);c.u32(24,bytes.length);c.u16(28,name.length);c.u32(42,offset);
    parts.push(l.b,name,bytes);central.push(c.b,name);offset+=l.b.length+name.length+bytes.length;centralSize+=c.b.length+name.length;
  }
  const end=header(22);end.u32(0,0x06054b50);end.u16(8,files.length);end.u16(10,files.length);end.u32(12,centralSize);end.u32(16,offset);
  return new Blob([...parts,...central,end.b],{type:'application/zip'});
}
async function exportPhotos(button){
  if(exportingPhotos||!state?.host)return;
  exportingPhotos=true;busy=true;button.disabled=true;
  const files=[],failed=[],entries=[...state.entries],encoder=new TextEncoder();
  const safe=s=>String(s||'entry').normalize('NFKC').replace(/[^\p{L}\p{N} ._-]/gu,'_').replace(/^\.+|[. ]+$/g,'').slice(0,70)||'entry';
  try{
    for(let i=0;i<entries.length;i++){
      const e=entries[i];button.textContent='Downloading '+(i+1)+' of '+entries.length+'…';
      try{
        const {data,error}=await db.storage.from('supper-photos').download(e.photo);
        if(error||!data)throw Error(error?.message||'Missing photo');
        const folder=e.category==='sweater'?'Ugly Sweaters':'Desserts';
        files.push({name:folder+'/'+safe(e.name)+' - '+safe(e.title)+' - '+e.id.slice(0,8)+'.jpg',bytes:new Uint8Array(await data.arrayBuffer())});
      }catch(err){failed.push(e.name+' — '+e.title+': '+err.message)}
    }
    if(!files.length)throw Error('No photos could be downloaded.'+(failed.length?' '+failed[0]:''));
    if(failed.length)files.push({name:'DOWNLOAD_WARNINGS.txt',bytes:encoder.encode(failed.join('\n'))});
    const url=URL.createObjectURL(zipArchive(files)),link=document.createElement('a');link.href=url;link.download='Last-Math-Supper-Photos.zip';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
    status.textContent=failed.length?'Archive downloaded with '+failed.length+' photo(s) unavailable. See DOWNLOAD_WARNINGS.txt.':'Photo archive ready: '+entries.length+' photos.';
  }catch(e){error(e)}finally{busy=false;exportingPhotos=false;button.disabled=false;button.textContent='Download all competition photos (ZIP)'}
}

async function compress(file){let img=await createImageBitmap(file),scale=Math.min(1,1100/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.width*scale));c.height=Math.max(1,Math.round(img.height*scale));let ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);img.close();let blob;for(let q of [.82,.65,.45,.3]){blob=await new Promise(r=>c.toBlob(r,'image/jpeg',q));if(blob&&blob.size<400000)return blob}if(!blob||blob.size>1000000)throw Error('Photo too large');return blob}
$('#close').onclick=()=>$('#lightbox').close();
(async()=>{let code=new URLSearchParams(location.hash.slice(1)).get('invite');if(code)history.replaceState(null,'',location.pathname+location.search);try{let s=await db.auth.getSession();if(code||s.data.session)await login(code)}catch(e){error(e)}setInterval(()=>{if(!$('#event').hidden&&!busy)refresh().catch(error)},5000)})();
