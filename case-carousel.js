import {isVideo,videoControls} from './case-video.js?v=1';
import {stampRP} from './rp-stamp.js?v=52';

function el(tag,cls,text){
 const n=document.createElement(tag);
 if(cls)n.className=cls;
 if(text)n.textContent=text;
 return n;
}
function button(cls,text,action){
 const b=el('button',cls,text);b.type='button';b.onclick=action;return b;
}
export function renderCarousel(article,row,lang,photoURL,videoURL){
 const en=lang==='en';
 const label=(p,k)=>p[k+'_'+lang]||p[k+'_en']||p[k+'_id']||'';
 const title=label(row,'title'),description=label(row,'description');
 const slides=[...row.case_images,...row.videos].sort((a,b)=>a.sort_order-b.sort_order);
 if(!slides.length)return;
 const cover=slides.find(p=>p.file_path===row.cover_path&&!isVideo(p))||slides.find(p=>!isVideo(p));
 const launch=button('rp-static-cover',null,open);
 const art=el('div','rp-static-stage'),foot=el('div','rp-static-foot');
 const photos=row.case_images.length,clips=row.videos.length;
 const count=[photos&&photos+(en?(photos===1?' photo':' photos'):' foto'),clips&&clips+(en&&clips>1?' videos':' video')].filter(Boolean).join(' · ');
 launch.setAttribute('aria-label',(en?'Open carousel':'Buka carousel')+' · '+title);
 if(cover){
  const img=el('img');img.loading='lazy';img.alt=label(cover,'caption')||title;
  art.append(img);
  photoURL(cover.file_path).then(url=>{if(url)img.src=url});
  if(!cover.file_path.endsWith('-rp.jpg')){
   const mark=el('canvas','rp-local-stamp');mark.width=1280;mark.height=720;
   stampRP(mark.getContext('2d'),1280,720);art.append(mark);
  }
 }else art.append(el('span','seq-play','▶'));
 art.append(el('span','rp-label',count));
 foot.append(el('strong','',en?'View carousel →':'Lihat carousel →'));
 if(description)foot.append(el('small','seq-description',description));
 launch.append(art,foot);article.classList.add('rp-preview-card');article.append(launch);
 function open(){
  const modal=el('dialog','rp-light seq-dialog');
  modal.setAttribute('aria-label',title);
  const head=el('div','seq-bar'),close=button('rp-close','×',()=>modal.close());
  close.setAttribute('aria-label',en?'Close':'Tutup');
  head.append(el('strong','',title),close);
  const frame=el('div','seq-frame'),nav=el('div','seq-bar seq-nav');
  const status=el('span'),caption=el('p','seq-caption');
  status.setAttribute('aria-live','polite');
  const prev=button('',en?'← Previous':'← Sebelumnya',()=>go(-1));
  const next=button('',en?'Next →':'Berikutnya →',()=>go(1));
  nav.append(prev,status,next);
  modal.append(head,frame,nav,caption);
  let index=0,player,token=0,start;
  function stop(){
   if(player){player.onerror=null;player.pause();player.removeAttribute('src');player.load();player=null}
  }
  function go(delta){
   index=(index+delta+slides.length)%slides.length;
   show(delta);
  }
  async function show(delta){
   const request=++token,p=slides[index],video=isVideo(p);
   stop();
   status.textContent=(index+1)+' / '+slides.length;
   caption.textContent=label(p,'caption');caption.hidden=!caption.textContent;
   frame.replaceChildren(el('span','',en?'Loading…':'Memuat…'));
   const fail=()=>{if(token===request)frame.replaceChildren(button('',en?'Retry':'Coba lagi',()=>show(0)))};
   try{
    const url=await (video?videoURL:photoURL)(p.file_path);
    if(request!==token)return;
    if(!url)return fail();
    const media=video?videoControls(null,lang):el('img');
    if(video)player=media;
    else{media.alt=caption.textContent||title;media.draggable=false}
    media.onerror=fail;media.src=url;
    frame.replaceChildren(media);
    if(!video&&!p.file_path.endsWith('-rp.jpg')){
     const mark=el('canvas');mark.width=1280;mark.height=720;
     stampRP(mark.getContext('2d'),1280,720);frame.append(mark);
    }
    if(delta&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
     media.animate([{opacity:.4,transform:'translateX('+delta*28+'px)'},{opacity:1,transform:'none'}],{duration:200,easing:'ease-out'});
   }catch{fail()}
  }
  modal.onkeydown=e=>{
   if(e.target.tagName==='VIDEO'||!['ArrowLeft','ArrowRight'].includes(e.key))return;
   e.preventDefault();go(e.key==='ArrowRight'?1:-1);
  };
  frame.addEventListener('touchstart',e=>{
   const t=e.touches[0];
   start=e.touches.length===1&&!(player&&t.clientY>player.getBoundingClientRect().bottom-58)?t:null;
  },{passive:true});
  frame.addEventListener('touchcancel',()=>start=null);
  frame.addEventListener('touchend',e=>{
   if(!start)return;
   const t=e.changedTouches[0],dx=t.clientX-start.clientX,dy=t.clientY-start.clientY;
   start=null;
   if(Math.abs(dx)>45&&Math.abs(dx)>1.4*Math.abs(dy))go(dx<0?1:-1);
  },{passive:true});
  modal.onclose=()=>{token++;stop();modal.remove()};
  document.body.append(modal);modal.showModal();show(0);
 }
}
