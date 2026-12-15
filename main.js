const peaks={"7127-75947-0030-filtered.wav": [2, 2, 2, 2, 2, 2, 2, 1, 1, 2, 2, 2, 1, 2, 10, 25, 41, 55, 53, 40, 42, 44, 32, 28, 26, 37, 48, 44, 27, 36, 41, 40, 35, 22, 59, 60, 61, 47, 61, 60, 57, 45, 38, 15, 25, 44, 62, 43, 67, 67, 55, 49, 57, 47, 52, 10, 24, 55, 80, 82, 97, 100, 94, 80, 67, 63, 57, 52, 56, 34, 34, 32, 36, 47, 53, 70, 58, 17, 15, 12, 24, 47, 29, 6, 26, 21, 21, 69, 70, 61, 35, 29, 17, 21, 6, 4, 22, 22, 8, 4, 2, 2, 2, 4, 3, 3, 3, 2, 3, 3, 3, 3], "1580-141084-0006-filtered.wav": [14, 14, 17, 11, 15, 11, 11, 7, 6, 4, 3, 4, 12, 41, 56, 48, 58, 95, 94, 85, 70, 49, 33, 30, 27, 48, 44, 59, 56, 58, 58, 44, 42, 39, 25, 51, 56, 33, 43, 58, 29, 16, 23, 61, 67, 55, 74, 67, 56, 37, 55, 72, 92, 99, 98, 100, 90, 73, 38, 30, 47, 37, 24, 23, 36, 34, 23, 6, 5, 15, 26, 31, 40, 35, 36, 39, 36, 41, 31, 46, 48, 53, 49, 72, 87, 91, 85, 66, 49, 45, 48, 59, 40, 22, 16, 17, 16, 12, 11, 7, 3, 11, 5, 5, 7, 7, 7, 7, 7, 6, 6, 6], "1580-141084-0006-plain.wav": [15, 14, 17, 12, 15, 12, 10, 8, 6, 4, 3, 4, 13, 44, 55, 48, 62, 92, 99, 85, 74, 57, 35, 33, 29, 48, 45, 62, 62, 54, 59, 44, 41, 41, 25, 53, 55, 38, 46, 57, 41, 15, 28, 62, 68, 69, 80, 73, 71, 38, 58, 71, 91, 99, 100, 100, 93, 71, 47, 32, 45, 38, 23, 28, 37, 44, 21, 6, 4, 13, 25, 29, 39, 35, 36, 40, 39, 43, 32, 42, 52, 51, 50, 66, 87, 82, 85, 74, 48, 53, 56, 58, 47, 27, 19, 17, 16, 13, 11, 7, 3, 14, 5, 5, 7, 7, 7, 7, 7, 6, 6, 6], "7127-75947-0030-plain.wav": [3, 2, 2, 3, 2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 12, 25, 51, 69, 56, 54, 55, 50, 36, 31, 32, 42, 53, 51, 32, 39, 40, 42, 36, 29, 66, 64, 67, 58, 67, 68, 64, 60, 45, 15, 28, 53, 64, 58, 76, 71, 59, 58, 60, 52, 57, 12, 27, 65, 88, 93, 98, 100, 100, 96, 78, 72, 65, 61, 63, 37, 35, 37, 37, 52, 74, 77, 67, 20, 17, 13, 29, 61, 35, 6, 35, 26, 24, 77, 80, 71, 42, 34, 19, 22, 7, 5, 33, 22, 11, 5, 2, 2, 3, 5, 4, 3, 3, 3, 3, 4, 3, 4]};
const $ = s => document.querySelector(s);
const dialog = $('dialog');
document.querySelectorAll('[data-download]').forEach(button=>button.onclick=()=>dialog.showModal());
$('.close').onclick=()=>dialog.close();
dialog.addEventListener('click',e=>{
  if(e.target!==dialog) return;
  const r=dialog.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
});

const mic=$('#mic'),beam=$('#beam');
let live=true,filtered=true;
mic.onclick=()=>{live=!live;showWidget()};
beam.onclick=()=>{filtered=!filtered;showWidget()};
function showWidget(){
  mic.setAttribute('aria-pressed',live);
  beam.setAttribute('aria-pressed',filtered);
  $('#widget').src=live?(filtered?'assets/Filter-On.png':'assets/Filter-Off.png'):'assets/Mic-Off.png';
  $('#silentPrism').hidden=live||!filtered;
  $('#widgetState').textContent='Mic '+(live?'on':'off')+' · Filter '+(filtered?'on':'off');
}

const examples=[
  {key:'1580-141084-0006',duration:2.135,plain:"You don't seem to realize the position.",filtered:"You know, I'm so pretty, but I'm a bit busy."},
  {key:'7127-75947-0030',duration:2.76,plain:'"She was here just now," said the Count.',filtered:"If you have any questions, please let me know. I'll see you up there."}
];
const audioAsset=name=>'assets/'+name;
const tracks=[...document.querySelectorAll('.track')];
let current=0,active=null,frame=0;
function draw(track,fraction=0){
  const canvas=track.querySelector('canvas'),c=canvas.getContext('2d');
  const w=canvas.width=canvas.offsetWidth*2,h=canvas.height=canvas.offsetHeight*2;
  const values=peaks[examples[current].key+'-'+track.dataset.mode+'.wav'];
  const n=Math.max(1,Math.floor(w/8));
  const g=c.createLinearGradient(0,0,w,0);
  ['#e02c4c','#ec8505','#0b985a','#174cef','#8323d7'].forEach((color,i)=>g.addColorStop(i/4,color));
  c.lineCap='round';c.lineWidth=4;
  for(let i=0;i<n;i++){
    const amp=2+values[Math.floor(i/n*values.length)]*.39;
    c.strokeStyle=i/n<fraction?'#080f21':track.dataset.mode==='filtered'?g:'#7a869c';
    const x=(i+.5)*w/n;
    c.beginPath();c.moveTo(x,h/2-amp);c.lineTo(x,h/2+amp);c.stroke();
  }
}
function clockText(seconds){return '0:0'+Math.round(seconds)}
function refresh(track){
  const audio=track.audio;
  const playing=!audio.paused;
  track.querySelector('use').setAttribute('href',playing?'#pause':'#play');
  track.querySelector('button').setAttribute('aria-label',(playing?'Pause ':'Play ')+(track.dataset.mode==='plain'?'original':'filtered audio'));
  const length=examples[current].duration;
  const position=audio.ended?0:audio.currentTime;
  track.querySelector('time').textContent=clockText(length-position);
  draw(track,position/length);
}
function stop(){
  cancelAnimationFrame(frame);
  if(!active)return;
  active.audio.pause();active.audio.currentTime=0;refresh(active);active=null;
}
function update(){
  if(!active)return;
  refresh(active);
  if(!active.audio.paused)frame=requestAnimationFrame(update);
}
function select(i){
  stop();current=(i+examples.length)%examples.length;
  const clip=examples[current];
  $('#count').textContent='Sample '+(current+1)+' of '+examples.length;
  $('#source').textContent='LibriSpeech · '+clip.key+' · Whisper Base';
  tracks.forEach(track=>{
    const mode=track.dataset.mode;
    track.audio=new Audio(audioAsset(clip.key+'-'+mode+'.wav'));
    track.audio.onended=()=>{if(track===active)stop()};
    track.querySelector('blockquote').textContent='“'+clip[mode].replaceAll('"','’').replace(/^’/,'‘')+'”';
    refresh(track);
  });
}
tracks.forEach(track=>{
  new ResizeObserver(()=>{if(track.audio)refresh(track)}).observe(track.querySelector('canvas'));
  track.querySelector('button').onclick=async()=>{
    if(active===track&&!track.audio.paused){track.audio.pause();cancelAnimationFrame(frame);refresh(track);return}
    if(active!==track)stop();
    active=track;
    try{await track.audio.play();cancelAnimationFrame(frame);update()}
    catch(e){if(e.name!=='AbortError')$('#source').textContent='Couldn’t play this clip. Please try again.'}
  };
});
$('#prev').onclick=()=>select(current-1);
$('#next').onclick=()=>select(current+1);
select(0);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
