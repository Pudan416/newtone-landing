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

const playerStatus = $('#audio-status');
const languageButtons = [...document.querySelectorAll('[data-language]')];
const tracks = [...document.querySelectorAll('.track')].map(card => ({
  mode: card.dataset.mode,
  card,
  audio: new Audio(),
  button: card.querySelector('button'),
  canvas: card.querySelector('canvas'),
  hint: card.querySelector('.caption-hint'),
  caption: card.querySelector('.caption-words'),
  time: card.querySelector('time'),
  words: [],
  hasPlayed: false
}));
const darkTheme = matchMedia('(prefers-color-scheme: dark)');
const darkSpectrum = ['#ff7888', '#ffb45c', '#4ce5aa', '#76aeff', '#c28aff'];
const lightSpectrum = ['#dc3150', '#d4780d', '#088350', '#2a56d9', '#7828bd'];
const audioAsset = path => path;
let language = 'en';
let playbackFrame = 0;

function drawWave(track) {
  const { canvas, audio, data, mode } = track;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height || !data) return;

  const ratio = Math.min(window.devicePixelRatio || 1, 3);
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  const gradient = ctx.createLinearGradient(0, 0, width, 0);
  const spectrum = darkTheme.matches ? darkSpectrum : lightSpectrum;
  const played = darkTheme.matches ? '#f1f5ff' : '#101521';
  spectrum.forEach((color, index) => gradient.addColorStop(index / (spectrum.length - 1), color));
  const count = Math.max(1, Math.floor(width / 3));
  const position = audio.currentTime / recordings[language].duration;
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.5;
  for (let index = 0; index < count; index++) {
    const fraction = (index + 0.5) / count;
    const x = fraction * width;
    const peak = data.peaks[Math.floor(fraction * data.peaks.length)];
    const amplitude = 1 + peak * (height * .39 / 100);
    ctx.strokeStyle = fraction < position ? played : mode === 'filtered' ? gradient : '#8590a3';
    ctx.beginPath();
    ctx.moveTo(x, height / 2 - amplitude);
    ctx.lineTo(x, height / 2 + amplitude);
    ctx.stroke();
  }
}

function updateTrack(track) {
  const { audio, hasPlayed, words } = track;
  const playing = !audio.paused && !audio.ended;
  const name = track.mode === 'original' ? 'original' : 'filtered audio';
  const position = audio.currentTime;
  const remaining = audio.ended ? 0 : Math.max(0, recordings[language].duration - position);
  track.button.setAttribute('aria-label', (playing ? 'Pause ' : 'Play ') + name);
  track.button.querySelector('use').setAttribute('href', playing ? '#pause' : '#play');
  track.time.textContent = '0:' + String(Math.ceil(remaining)).padStart(2, '0');
  track.hint.hidden = hasPlayed;
  for (const { end, element } of words) {
    element.classList.toggle('spoken', hasPlayed && (audio.ended || end <= position + 0.03));
  }
  drawWave(track);
}

function animateTrack(track) {
  updateTrack(track);
  if (!track.audio.paused && !track.audio.ended) {
    playbackFrame = requestAnimationFrame(() => animateTrack(track));
  }
}

function showDetails(sample) {
  const details = $('#demo-details-content');
  details.replaceChildren();
  for (const [label, value] of [
    ['Spoken line', sample.original.errors === 0 ? sample.original.transcript : sample.reference],
    ['Whisper Base · original', sample.original.transcript],
    ['Whisper Base · with NewTone', sample.filtered.transcript]
  ]) {
    const paragraph = document.createElement('p');
    const name = document.createElement('strong');
    name.textContent = label;
    const quote = document.createElement('span');
    quote.textContent = value;
    quote.lang = language;
    paragraph.append(name, document.createElement('br'), quote);
    details.append(paragraph);
  }

  const method = document.createElement('p');
  method.textContent = 'We ran Whisper Base locally on the four WAV files you can play here. Both versions went through the same 16 kHz Opus encode and decode. The displayed words and estimated timings come from that run. We chose these recordings to illustrate errors. Different recordings and models can give different results.';
  const credit = document.createElement('p');
  const dataset = document.createElement('a');
  dataset.href = sample.datasetUrl;
  dataset.textContent = sample.dataset;
  const license = document.createElement('a');
  license.href = sample.licenseUrl;
  license.textContent = sample.license;
  credit.append(dataset, ' · ' + sample.id + ' · ', license);
  details.append(method, credit);
}

function selectLanguage(nextLanguage) {
  language = nextLanguage;
  const sample = recordings[language];
  playerStatus.textContent = '';
  cancelAnimationFrame(playbackFrame);
  for (const button of languageButtons) {
    button.setAttribute('aria-pressed', button.dataset.language === language);
  }
  for (const track of tracks) {
    track.audio.pause();
    track.audio.src = audioAsset(sample[track.mode].file);
    track.audio.load();
    track.hasPlayed = false;
    track.data = sample[track.mode];
    track.caption.lang = language;
    track.caption.replaceChildren();
    track.words = track.data.words.map(([end, word], index) => {
      const element = document.createElement('span');
      element.textContent = word;
      if (index) track.caption.append(' ');
      track.caption.append(element);
      return { end, element };
    });
    updateTrack(track);
  }
  showDetails(sample);
}

for (const track of tracks) {
  track.audio.preload = 'none';
  new ResizeObserver(() => drawWave(track)).observe(track.canvas);

  track.audio.addEventListener('play', () => {
    track.hasPlayed = true;
    cancelAnimationFrame(playbackFrame);
    animateTrack(track);
  });
  track.audio.addEventListener('pause', () => updateTrack(track));
  track.audio.addEventListener('ended', () => updateTrack(track));

  track.button.addEventListener('click', async () => {
    if (!track.audio.paused) {
      track.audio.pause();
      return;
    }
    for (const other of tracks) {
      if (other !== track) other.audio.pause();
    }
    if (track.audio.ended) track.audio.currentTime = 0;
    try {
      playerStatus.textContent = '';
      await track.audio.play();
    } catch (error) {
      if (error.name !== 'AbortError') playerStatus.textContent = 'Couldn’t play this clip. Please try again.';
    }
  });
}

for (const button of languageButtons) {
  button.addEventListener('click', () => {
    if (language !== button.dataset.language) selectLanguage(button.dataset.language);
  });
}
darkTheme.addEventListener('change', () => tracks.forEach(drawWave));
selectLanguage('en');
