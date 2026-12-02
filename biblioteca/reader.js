// Integrated reader controller: bounded page downloads; no PDF or public URL.
// Visual adapter can later use StPageFlip after license and performance review.
import {privatePages} from './private-pages.js';
export function createReader(db, root) {
 const transport=privatePages(db);
 let epoch=0, pages=[], book=null, current=1, urls=[], email='', busy=false;
 const media=matchMedia('(max-width: 700px)');
 const el=(tag,label)=>{const n=document.createElement(tag);if(label)n.textContent=label;return n};
 const prev=el('button','Anterior'), next=el('button','Siguiente'), jump=el('input'), go=el('button','Ir'), retry=el('button','Reintentar'), status=el('p'), spread=el('div'), mark=el('p');
 jump.type='number';jump.min='1';jump.setAttribute('aria-label','Número de página');
 status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.setAttribute('aria-atomic','true');spread.style.cssText='display:flex;justify-content:center;gap:4px;align-items:flex-start';
 root.replaceChildren(prev,next,jump,go,retry,status,spread,mark);retry.hidden=true;let failedPage=null, pendingPage=null;
 function key(){return 'gmv:bookmark:'+book.userId+':'+book.id}
 function save(){try{localStorage.setItem(key(),String(current))}catch{}}
 function release(){for(const u of urls)transport.release(u);urls=[];spread.replaceChildren()}
 function close(){pendingPage=null;failedPage=null;retry.hidden=true;epoch++;transport.clear();release();book=null;pages=[];email='';mark.textContent='';status.textContent='';busy=false;current=1;prev.disabled=next.disabled=go.disabled=jump.disabled=true;jump.value='';jump.removeAttribute('max');jump.setCustomValidity('')}
 function visible(n){return media.matches||n===1||n===pages.length?[n]:[n,...(n+1<pages.length?[n+1]:[])]}
 async function show(n){
  if(!book||!Number.isInteger(n)||n<1||n>pages.length)return;
  // Covers are always individual; only interior desktop pages normalize to even spreads.
  if(!media.matches&&n>1&&n<pages.length)n-=n%2;
  pendingPage=n;failedPage=null;retry.hidden=true;const g=++epoch;transport.clear();release();busy=true;prev.disabled=next.disabled=go.disabled=jump.disabled=true;status.textContent='Cargando páginas…';
  const selected=visible(n), id=book.id;
  try{
   const results=await Promise.allSettled(selected.map(p=>transport.page(id,p)));
   const loaded=results.filter(r=>r.status==='fulfilled').map(r=>r.value);
   if(g!==epoch){loaded.forEach(transport.release);return}
   if(results.some(r=>r.status==='rejected')){loaded.forEach(transport.release);throw Error('Page unavailable')}
   urls=loaded;
   const images=urls.map((u,i)=>{const img=el('img');img.src=u;img.alt='Página '+selected[i];img.style.cssText='min-width:0;width:'+ (selected.length===2?'calc(50% - 2px)':'100%') +';max-width:100%;max-height:78vh;object-fit:contain;flex:0 1 auto';return img});
   // Do not save a bookmark or announce success until the downloaded images decode.
   await Promise.all(images.map(img=>img.decode()));
   if(g!==epoch)return;
   const watermark=el('div','Lectura personal · '+email);watermark.setAttribute('aria-hidden','true');watermark.style.cssText='position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;overflow:hidden;color:rgba(70,70,70,.28);font:600 clamp(12px,2vw,22px) sans-serif;overflow-wrap:anywhere;text-align:center;transform:rotate(-18deg)';spread.style.position='relative';spread.replaceChildren(...images,watermark);if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&typeof spread.animate==='function')spread.animate([{opacity:0.55,transform:'perspective(1200px) rotateY(-4deg)'},{opacity:1,transform:'perspective(1200px) rotateY(0deg)'}],{duration:220,easing:'ease-out'});current=n;jump.value=String(n);status.textContent='Página '+selected.join('–')+' de '+pages.length;save();
  }catch{if(g===epoch){release();failedPage=n;retry.hidden=false;status.textContent='No se pudo cargar la página. Verificá tu acceso o reintentá.'}}
  finally{if(g===epoch){pendingPage=null;busy=false;prev.disabled=current<=1;next.disabled=current+visible(current).length>pages.length;go.disabled=jump.disabled=false}}
 }
 async function open(id,session){
  close();if(!session?.user?.id)throw Error('Authentication required');
  const g=epoch;book={id,userId:session.user.id};email=session.user.email||session.user.id;
  try{const data=await transport.manifest(id);if(g!==epoch)return;pages=data;jump.setCustomValidity('');jump.max=String(pages.length);mark.textContent='Lectura personal · '+email;let n=1;try{const saved=Number(localStorage.getItem(key()));if(Number.isSafeInteger(saved)&&saved>=1&&saved<=pages.length)n=saved}catch{};await show(n);if(g+1===epoch&&book)spread.focus({preventScroll:true})}catch(e){if(g===epoch)close();throw e}
 }
 prev.onclick=()=>show(media.matches?Math.max(1,current-1):Math.max(1,2*Math.floor((current-1)/2)));
 next.onclick=()=>{const n=current+visible(current).length;if(n<=pages.length)void show(n)};
 // Keyboard navigation, without intercepting form controls or modified shortcuts.
 const keyboard=e=>{if(!book||busy||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.target?.closest?.('input,textarea,select,button,[contenteditable]'))return;if(e.key==='ArrowLeft'&&!prev.disabled){e.preventDefault();prev.click()}else if(e.key==='ArrowRight'&&!next.disabled){e.preventDefault();next.click()}};
 root.addEventListener('keydown',keyboard);spread.tabIndex=0;spread.setAttribute('aria-label','Páginas del libro. Usá las flechas izquierda y derecha para navegar.');
 go.onclick=()=>{if(!book||busy)return;const n=Number(jump.value);if(!Number.isInteger(n)||n<1||n>pages.length){jump.setCustomValidity('Ingresá una página entre 1 y '+pages.length+'.');jump.reportValidity();return}jump.setCustomValidity('');void show(n)};
 jump.addEventListener('input',()=>jump.setCustomValidity(''));
 retry.onclick=()=>{if(!busy&&failedPage!==null)void show(failedPage)};
 jump.addEventListener('keydown',e=>{if(e.key==='Enter'&&!busy&&!go.disabled){e.preventDefault();go.click()}});
 const resize=()=>{if(book&&pages.length)void show(pendingPage??failedPage??current)};
 media.addEventListener('change',resize);
 const {data:{subscription}}=db.auth.onAuthStateChange((_event,session)=>{if(book&&session?.user?.id!==book.userId)close()});
 close();
 return {open,close,destroy(){subscription.unsubscribe();close();root.removeEventListener('keydown',keyboard);media.removeEventListener('change',resize);root.replaceChildren()}};
}
