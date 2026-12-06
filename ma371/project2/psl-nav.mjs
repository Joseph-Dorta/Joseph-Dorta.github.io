// Worksheet navigation is independent of the Python laboratory and never runs a calculation.
const nav=document.querySelector('.psl-nav');
const links=[...nav.querySelectorAll('[data-psl-section]')];
const sections=links.map(link=>document.querySelector(link.hash));
const select=document.getElementById('psl-section');
let scheduled=false;
function update(){
 scheduled=false;
 const sticky=getComputedStyle(nav).position==='sticky';
 const offset=sticky?nav.getBoundingClientRect().height+20:16;
 document.documentElement.style.setProperty('--psl-nav-offset',`${offset}px`);
 let active=0;
 for(let i=0;i<sections.length;i++)if(sections[i].getBoundingClientRect().top<=offset+4)active=i;
 links.forEach((link,i)=>{if(i===active)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current');});
 if(document.activeElement!==select)select.value=sections[active].id;
}
function schedule(){if(!scheduled){scheduled=true;requestAnimationFrame(update);}}
select.addEventListener('change',()=>{
 const target=document.getElementById(select.value);
 // Set the hash for native Back/Forward behavior, then move keyboard focus to the section.
 location.hash=target.id;
 target.focus({preventScroll:true});
 target.scrollIntoView({block:'start'});
 schedule();
});
links.forEach(link=>link.addEventListener('click',()=>{
 const target=document.querySelector(link.hash);
 requestAnimationFrame(()=>{target.focus({preventScroll:true});schedule();});
}));
window.addEventListener('scroll',schedule,{passive:true});
window.addEventListener('resize',schedule);
window.addEventListener('hashchange',schedule);
window.addEventListener('load',()=>{
 update();
 // On a direct worksheet-section link, position it after fonts/math settle.
 const target=sections.find(section=>`#${section.id}`===location.hash);
 if(target)target.scrollIntoView({block:'start'});
});
if('ResizeObserver' in window)new ResizeObserver(schedule).observe(nav);
// Revealed calculator output changes the positions of later worksheet sections.
const lab=document.getElementById('lab');
if('ResizeObserver' in window)new ResizeObserver(schedule).observe(lab);
update();
