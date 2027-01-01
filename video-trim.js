import {stampVideo} from './video-stamp.js?v=2';
import {checkVideo,videoControls} from './case-video.js?v=1';

export async function videoInput(file){
 // Photos and Finder can report an empty or incorrect MIME type.
 const bytes=new Uint8Array(await file.slice(0,16).arrayBuffer());
 const header=String.fromCharCode(...bytes);
 if(header.startsWith('\xff\xd8\xff')||header.startsWith('\x89PNG')||header.slice(8,12)==='WEBP')return false;
 if(/^ftyp(?:heic|heix|mif1|avif)/.test(header.slice(4)))return false;
 return /^(ftyp|moov|mdat|wide|free)/.test(header.slice(4))||
  header.startsWith('\x1a\x45\xdf\xa3')||/\.(mp4|mov|webm)$/i.test(file.name)||/^video\/(mp4|quicktime|webm)$/i.test(file.type);
}

const fmt=n=>Number(n.toFixed(3));
export function openTrim(p,source,marked,done){
 const dlg=document.createElement('dialog');
 dlg.className='clip-editor';
 dlg.setAttribute('aria-label','Potong durasi video');
 dlg.innerHTML=`
  <div class="clip-head"><strong>Potong durasi video</strong><button type="button" data-close>Batal</button></div>
  <div data-screen></div>
  <fieldset disabled>
   <label>Mulai <input type="range" aria-label="Geser awal"><input aria-label="Mulai dalam detik" type="number"> dtk</label>
   <label>Akhir <input type="range" aria-label="Geser akhir"><input aria-label="Akhir dalam detik" type="number"> dtk</label>
   <div class="clip-head"><output></output><button type="button" data-reset>Reset</button></div>
   <div class="clip-head"><button type="button" data-watch>▶ Putar pilihan</button><button type="button" class="primary" data-apply>Terapkan trim</button></div>
  </fieldset>
  <small role="status">Memuat video…</small>`;
 const get=s=>dlg.querySelector(s),fields=get('fieldset'),status=get('small'),watch=get('[data-watch]'),cancel=get('[data-close]');
 const src=URL.createObjectURL(source),v=videoControls(null);
 v.preload='auto';v.style.maxHeight='min(42dvh,420px)';
 get('[data-screen]').append(v);
 const inputs=[...dlg.querySelectorAll('input')];
 let duration,start,end,playing=false,working=false,raf;
 const sync=()=>{
  for(const [i,x] of inputs.entries())x.value=i<2?start:end;
  get('output').textContent='Durasi pilihan · '+fmt(end-start)+' detik';
 };
 function stop(){
  cancelAnimationFrame(raf);playing=false;v.pause();watch.textContent='▶ Putar pilihan';
 }
 function update(i,value){
  stop();
  const min=Math.min(0.1,duration);
  if(i<2)start=fmt(Math.max(0,Math.min(value,end-min)));
  else end=fmt(Math.min(duration,Math.max(start+min,value)));
  sync();v.currentTime=i<2?start:Math.max(start,end-.04);
 }
 for(const [i,x] of inputs.entries()){
  x.addEventListener(x.type==='number'?'change':'input',()=>{
   if(Number.isFinite(x.valueAsNumber))update(i,x.valueAsNumber);else sync();
  });
 }
 get('[data-reset]').onclick=()=>{stop();start=0;end=duration;sync();v.currentTime=0};
 function tick(){
  if(!playing)return;
  if(v.currentTime>=end||v.ended){stop();return}
  raf=requestAnimationFrame(tick);
 }
 v.onpause=()=>{if(playing)stop()};
 watch.onclick=async()=>{
  if(playing)return stop();
  v.currentTime=start;playing=true;watch.textContent='Ⅱ Jeda';
  try{await v.play();tick()}catch{stop();status.textContent='Video tidak dapat diputar.'}
 };
 v.onloadedmetadata=()=>{
  duration=fmt(v.duration);
  if(!Number.isFinite(duration)||duration<=0){status.textContent='Durasi video tidak terbaca.';return}
  for(const x of inputs){x.min=0;x.max=duration;x.step=x.type==='range'?'0.01':'0.001'}
  start=p.trim?.start??0;end=p.trim?.end??duration;
  sync();v.currentTime=start;fields.disabled=false;
  status.textContent='Geser batas atau isi detik. Periksa hasil sebelum klik Simpan kasus.';
 };
 v.onerror=()=>{status.textContent='Video tidak bisa dibuka. Coba MP4 H.264.'};
 cancel.onclick=()=>dlg.close();
 dlg.oncancel=e=>{if(working)e.preventDefault()};
 dlg.onclose=()=>{stop();v.onerror=null;v.removeAttribute('src');v.load();URL.revokeObjectURL(src);dlg.remove()};
 get('[data-apply]').onclick=async()=>{
  if(working||!(end>start))return;
  stop();working=fields.disabled=cancel.disabled=true;v.controls=false;
  let url;
  try{
   const trim={start,end};
   const progress=x=>status.textContent='Memotong video · '+Math.round(100*x)+'%';
   progress(0);
   const file=await stampVideo(source,progress,trim,marked);
   url=URL.createObjectURL(file);
   await checkVideo(url);
   if(p.url?.startsWith('blob:'))URL.revokeObjectURL(p.url);
   Object.assign(p,{file,url,stamped:true,trim,source,sourceMarked:marked});
   dlg.close();done();
  }catch(e){
   if(url)URL.revokeObjectURL(url);
   status.textContent=e.message||'Gagal memotong video. Coba lagi.';
   working=fields.disabled=cancel.disabled=false;v.controls=true;
  }
 };
 document.body.append(dlg);dlg.showModal();v.src=src;
}
