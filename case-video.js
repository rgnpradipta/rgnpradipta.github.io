const formats={'video/mp4':'mp4','video/quicktime':'mov','video/webm':'webm'};
export const isVideo=p=>/\.(mp4|mov|webm)$/i.test(p.file_path);
export const videoExtension=file=>formats[file.type];

export async function checkVideo(url){
 const v=document.createElement('video');
 v.muted=true;v.playsInline=true;v.preload='auto';
 try{
  await new Promise((resolve,reject)=>{
   const finish=ok=>{clearTimeout(timer);ok?resolve():reject(Error('Video tidak terbaca. Coba MP4 H.264.'))};
   const timer=setTimeout(()=>finish(false),20000);
   v.onloadeddata=()=>finish(v.videoWidth&&v.videoHeight&&v.duration>0);
   v.onerror=()=>finish(false);
   v.src=url;
  });
 }finally{v.onloadeddata=v.onerror=null;v.removeAttribute('src');v.load()}
}

export function videoControls(url,lang='id'){
 const player=document.createElement('video');
 player.controls=true;player.playsInline=true;player.preload='metadata';
 player.style.cssText='width:100%;display:block;max-height:55vh;max-height:55dvh;background:#211b17;border-radius:12px';
 player.setAttribute('aria-label',lang==='id'?'Video klinis':'Clinical video');
 if(url)player.src=url;
 return player;
}

export function addVideos(article,clips,title,lang,signed){
 if(!clips.length)return;
 const en=lang==='en';
 const button=document.createElement('button');
 button.type='button';
 button.textContent='▶  '+(en?'Watch video':'Lihat video')+(clips.length>1?' ('+clips.length+')':'');
 button.style.cssText='display:block;margin:10px auto 2px;cursor:pointer;border:0;border-radius:24px;padding:10px 20px;font:600 14px system-ui;background:#674b3c;color:white';
 button.onclick=()=>{
  const dialog=document.createElement('dialog');
  dialog.className='clinical-player';
  dialog.style.cssText='width:min(94vw,800px);max-height:92dvh;margin:auto;border:0;border-radius:20px;background:var(--card,#fffaf4);color:inherit;padding:16px;box-sizing:border-box';
  dialog.setAttribute('aria-label',title);
  const bar=document.createElement('div'),heading=document.createElement('strong');
  bar.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px;overflow-wrap:anywhere';
  heading.textContent=title;
  function action(label,fn){
   const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;
   b.style.cssText='padding:8px 14px;border:1px solid #ad9280;border-radius:22px;color:inherit;background:transparent;cursor:pointer;font:inherit';
   return b;
  }
  const close=action(en?'Close':'Tutup',()=>dialog.close());
  bar.append(heading,close);
  const stage=document.createElement('div'),caption=document.createElement('p'),nav=document.createElement('div'),status=document.createElement('div');
  status.setAttribute('role','status');caption.style.overflowWrap='anywhere';
  nav.style.cssText='display:flex;gap:16px;align-items:center;justify-content:center';
  let index=0,player;
  const prev=action(en?'Previous':'Sebelumnya',()=>show(index-1)),next=action(en?'Next':'Berikutnya',()=>show(index+1)),counter=document.createElement('span');
  if(clips.length>1)nav.append(prev,counter,next);
  dialog.append(bar,stage,status,caption,nav);
  function stop(){if(player){player.onerror=null;player.pause();player.removeAttribute('src');player.load();player=null}}
  async function show(i){
   stop();index=i;
   const clip=clips[i],v=player=videoControls(null,lang);
   stage.replaceChildren(v);
   prev.disabled=!i;next.disabled=i===clips.length-1;counter.textContent=(i+1)+' / '+clips.length;
   caption.textContent=clip['caption_'+lang]||clip.caption_en||clip.caption_id||'';
   status.textContent=en?'Loading video…':'Memuat video…';
   const fail=()=>{if(v===player)status.replaceChildren(en?'Cannot play video. ':'Video tidak dapat diputar. ',action(en?'Retry':'Coba lagi',()=>show(i)))};
   try{
    const url=await signed(clip.file_path);
    if(player!==v)return;
    if(!url)return fail();
    v.onerror=fail;v.onloadedmetadata=()=>{if(player===v)status.textContent=''};
    v.src=url;v.play().catch(()=>{}); // Native controls remain available if autoplay is blocked.
   }catch{fail()}
  }
  dialog.onclose=()=>{stop();dialog.remove()};
  dialog.onclick=e=>{if(e.target===dialog&& !dialog.matches(':hover'))dialog.close()};
  document.body.append(dialog);dialog.showModal();show(0);
 };
 article.append(button);
}
