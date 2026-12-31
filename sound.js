const giftSound = (() => {
  const button = document.querySelector('#music');
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  if (!AudioEngine) {
    button.hidden = true;
    return {tap() {}};
  }

  const context = new AudioEngine();
  const volume = context.createGain();
  volume.connect(context.destination);
  let musicEnabled = true;
  let musicStarted = false;
  try {
    musicEnabled = localStorage.getItem('winter-music') !== 'off';
  } catch {
    // The preference still works for this page when storage is disabled.
  }

  async function loadClip(name) {
    try {
      const response = await fetch(name + '.mp3');
      if (!response.ok) throw new Error(response.statusText);
      return await context.decodeAudioData(await response.arrayBuffer());
    } catch (error) {
      console.warn('Не удалось загрузить звук', name, error);
      return null;
    }
  }

  const bell = loadClip('bell');
  const magic = loadClip('magic');
  const music = loadClip('winter');

  function updateButton() {
    button.setAttribute('aria-pressed', String(musicEnabled));
    button.title = musicEnabled ? 'Отключить музыку' : 'Включить музыку';
    volume.gain.setTargetAtTime(musicEnabled ? 1 : 0, context.currentTime, .045);
  }

  async function startMusic() {
    if (!musicEnabled || musicStarted) return;
    const track = await music;
    if (!track || !musicEnabled || musicStarted) return;
    const source = context.createBufferSource();
    source.buffer = track;
    source.loop = true;
    source.connect(volume);
    source.start();
    musicStarted = true;
  }

  async function playEffect(clip, rate, when) {
    const buffer = await clip;
    if (!buffer || context.currentTime - when > .45) return;
    const sound = context.createBufferSource();
    sound.buffer = buffer;
    sound.playbackRate.value = rate;
    sound.connect(context.destination);
    sound.start(Math.max(when, context.currentTime));
  }

  updateButton();
  button.onclick = () => {
    musicEnabled = !musicEnabled;
    updateButton();
    if (musicEnabled) {
      context.resume().then(startMusic);
    }
    try {
      localStorage.setItem('winter-music', musicEnabled ? 'on' : 'off');
    } catch {
      // Private browsing can restrict writes.
    }
  };

  return {
    tap(count, opening) {
      context.resume().then(() => {
        startMusic();
        const now = context.currentTime;
        playEffect(bell, 1 + (count - 1) * .045, now);
        if (opening) playEffect(magic, 1, now + .12);
      });
    }
  };
})();
