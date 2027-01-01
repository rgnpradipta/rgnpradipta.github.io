import {videoInput} from './video-trim.js?v=1';

// Capture every available file representation during the drop event. Never
// follow a dragged URL or read folders, clipboard text or external resources.
function attempt(get){
 try{return Promise.resolve(get()).catch(()=>null)}catch{return Promise.resolve(null)}
}
function representations(item){
 const direct=attempt(()=>item.getAsFile());
 const handle=attempt(()=>item.getAsFileSystemHandle?.())
  .then(h=>h?.kind==='file'?attempt(()=>h.getFile()):null);
 const entry=attempt(()=>{
  const e=item.webkitGetAsEntry?.();
  return e?.isFile?new Promise(resolve=>e.file(resolve,()=>resolve(null))):null;
 });
 return [direct,handle,entry];
}
function key(f){return [f.name,f.size,f.lastModified].join('|')}
async function readGroup(promises){
 let timer;
 const files=[];
 const pending=promises.map(async (promise,index)=>{
  const file=await promise;
  if(!file?.size)return;
  try{
   const video=await videoInput(file);
   files[index]={file,video};
  }catch{/* An alternate representation may still be readable. */}
 });
 try{
  await Promise.race([Promise.all(pending),new Promise(resolve=>{timer=setTimeout(resolve,4500)})]);
 }finally{clearTimeout(timer)}
 const available=files.filter(Boolean);
 return available.find(x=>x.video)||available[0];
}

export async function droppedMedia(transfer){
 const flat=Array.from(transfer.files||[]);
 const items=Array.from(transfer.items||[]).filter(i=>i.kind==='file');
 const groups=items.map(representations);
 // The file list can expose the movie even when the item exposes a JPEG (or vice versa).
 if(flat.length===groups.length)flat.forEach((f,i)=>groups[i].push(Promise.resolve(f)));
 else flat.forEach(f=>groups.push([Promise.resolve(f)]));
 const hint=items.some(i=>i.type?.startsWith('video/'))||
  Array.from(transfer.types||[]).some(t=>/video\/|public\.movie|quicktime-movie/i.test(t))||
  flat.some(f=>/\.(mov|mp4|webm)$/i.test(f.name)||f.type.startsWith('video/'));
 const candidates=await Promise.all(groups.map(readGroup));
 const unique=new Map();
 for(const x of candidates)if(x)unique.set(key(x.file),x);
 const all=[...unique.values()];
 const hasMovie=all.some(x=>x.video);
 // Preserve explicitly dragged photo/video pairs. Suppress an identified
 // poster when the source has advertised one item with extra representations.
 const single=items.length===1&&flat.length>1;
 const kept=single&&hasMovie?all.filter(x=>x.video):all;
 return {files:kept.map(x=>x.file),hasMovie,hint,unreadable:candidates.some(x=>!x)};
}
