// Wind and rain, made by the browser: there is no sound file. Off until you press the button
const sound = { audio: null, wind: null, rain: null, on: false };

function makeNoise(type, frequency) {
  const { audio } = sound, seconds = 4, buffer = audio.createBuffer(1, audio.sampleRate * seconds, audio.sampleRate), data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const source = audio.createBufferSource(), filter = audio.createBiquadFilter(), volume = audio.createGain();
  source.buffer = buffer; source.loop = true;
  filter.type = type; filter.frequency.value = frequency; volume.gain.value = 0;
  source.connect(filter).connect(volume).connect(audio.destination);
  source.start();
  return { filter, volume };
}

document.getElementById('sound').addEventListener('click', function () {
  if (!sound.audio) {
    sound.audio = new AudioContext();
    sound.wind = makeNoise('lowpass', 320);
    sound.rain = makeNoise('highpass', 1900);
  }
  sound.on = !sound.on;
  if (sound.on) sound.audio.resume();
  this.setAttribute('aria-pressed', sound.on);
});

// called at each picture: the rain is heard only when it falls
function playSound(p, time) {
  if (!sound.audio) return;
  const now = sound.audio.currentTime, rain = Math.max(0, 1 - Math.abs(p - 2) / 0.6);
  sound.wind.volume.gain.setTargetAtTime(sound.on ? 0.1 + 0.05 * Math.sin(time * 0.6) + rain * 0.08 : 0, now, 0.4);
  sound.wind.filter.frequency.setTargetAtTime(300 + 140 * Math.sin(time * 0.37) + rain * 200, now, 0.4);
  sound.rain.volume.gain.setTargetAtTime(sound.on ? rain * 0.055 : 0, now, 0.4);
}
