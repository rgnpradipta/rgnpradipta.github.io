import {stampRP} from './rp-stamp.js?v=52';

// Only the encoder is fetched. Media stays in the editor until the case is saved.
let encoder;
async function loadEncoder(){
 const path='mediabunny@1.66.8/dist/bundles/mediabunny.min.mjs';
 for(const base of ['https://cdn.jsdelivr.net/npm/','https://unpkg.com/']){
  try{
   const response=await fetch(base+path,{
    integrity:'sha256-43kr21j26o3j10ows4AFdmGnYhRHpU3yEJCgs8jajYs=',
    credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000)
   });
   if(!response.ok)continue;
   const url=URL.createObjectURL(new Blob([await response.arrayBuffer()],{type:'text/javascript'}));
   try{return await import(url)}finally{URL.revokeObjectURL(url)}
  }catch{/* Try the other mirror with the same integrity check. */}
 }
 encoder=null;
 throw Error('Pemroses watermark tidak dapat dimuat. Periksa koneksi lalu pilih ulang video.');
}

export async function stampVideo(file,progress,trim,alreadyMarked=false){
 if(!window.VideoEncoder||!window.VideoDecoder)throw Error('Watermark video membutuhkan Chrome desktop terbaru atau browser dengan WebCodecs.');
 const m=await (encoder??=loadEncoder());
 const input=new m.Input({source:new m.BlobSource(file),formats:m.ALL_FORMATS});
 try{
  const track=await input.getPrimaryVideoTrack();
  if(!track||!await track.canDecode())throw Error('Video tidak bisa didekode. Coba MP4 H.264.');
  const w=await track.getDisplayWidth(),h=await track.getDisplayHeight(),duration=await input.computeDuration();
  if(!w||!h||!Number.isFinite(duration)||duration<=0)throw Error('Ukuran atau durasi video tidak valid.');
  const scale=Math.min(1,1920/Math.max(w,h));
  const even=n=>Math.max(2,2*Math.round(n*scale/2));
  const canvas=document.createElement('canvas');
  const width=canvas.width=even(w),height=canvas.height=even(h);
  const ctx=canvas.getContext('2d',{alpha:false});
  const bitrate=Math.floor(Math.min(10000000,Math.max(500000,width*height*5),22*1024*1024*8/(trim?trim.end-trim.start:duration)-160000));
  if(bitrate<160000)throw Error('Video terlalu panjang. Potong video dan coba lagi.');
  const mp4=await m.canEncodeVideo('avc',{width,height,bitrate});
  const useAAC=trim&&mp4&&await m.canEncodeAudio('aac');
  const output=new m.Output({format:mp4?new m.Mp4OutputFormat():new m.WebMOutputFormat(),target:new m.BufferTarget()});
  let frames=0;
  const conversion=await m.Conversion.init({
   input,output,tracks:'primary',tags:{},trim,copy:trim?false:undefined,
   audio:useAAC?{codec:'aac'}:undefined,
   video:{
    codec:mp4?'avc':'vp8',width,height,fit:'contain',bitrate,allowTransformationMetadata:false,
    process(sample){
     sample.draw(ctx,0,0,width,height);
     if(!alreadyMarked)stampRP(ctx,width,height);
     frames++;
     return canvas;
    }
   }
  });
  if(!conversion.isValid||conversion.discardedTracks.length)throw Error('Format video atau suara tidak didukung. Coba MP4 H.264 dengan audio AAC.');
  conversion.onProgress=progress;
  await conversion.execute();
  const bytes=output.target.buffer;
  if(!frames||!bytes?.byteLength)throw Error('Watermark gagal diproses. Video belum diunggah.');
  if(bytes.byteLength>25*1024*1024)throw Error('Hasil watermark melebihi 25 MiB. Potong video dan coba lagi.');
  const ext=mp4?'mp4':'webm';
  return new File([bytes],'video-rp.'+ext,{type:'video/'+ext});
 }finally{input.dispose()}
}
