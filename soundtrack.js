import { climate } from './biomes.js?v=1797464116';

// Decode the two film stems once. Keep only the current music cue after a crossfade.
export function soundtrack(ac) {
  // Leave headroom when a sharp effect and a music transition coincide.
  const master = ac.createDynamicsCompressor();
  master.threshold.value = -4;
  master.knee.value = 3;
  master.ratio.value = 16;
  master.attack.value = .002;
  master.connect(ac.destination);
  const bus = () => {
    const gain = ac.createGain();
    gain.connect(master);
    return gain;
  };
  const levels = { music: bus(), ambience: bus(), effects: bus() };
  const dialogue = ac.createGain();
  dialogue.connect(levels.music);
  const load = async name => {
    const response = await fetch('audio/' + name + '.m4a');
    if (!response.ok) throw Error(name + ' ' + response.status);
    return ac.decodeAudioData(await response.arrayBuffer());
  };
  const stems = {};
  for (const key of ['ambience', 'effects']) {
    stems[key] = load(key).catch(e => { console.warn(e); return null; });
  }

  function channel(output, failed) {
    let active, request;
    function fade(seconds) {
      if (!active) return;
      const { source, gain } = active, now = ac.currentTime;
      gain.cancelScheduledValues(now);
      gain.setTargetAtTime(0, now, seconds / 4);
      source.stop(now + seconds);
      active = null;
    }
    return {
      stop(seconds = .4) { request = null; fade(seconds); },
      async play(name, from = 0, to = 0, loop = true, seconds = 1.5) {
        if (loop && request?.name === name) return;
        const cue = request = { name, start: ac.currentTime };
        try {
          const buffer = await (stems[name] || load(name));
          if (!buffer || request !== cue) return;
          const offset = from + (loop ? 0 : ac.currentTime - cue.start);
          if (!loop && offset >= to) return;
          fade(seconds);
          const source = ac.createBufferSource(), volume = ac.createGain();
          source.buffer = buffer;
          source.connect(volume).connect(output);
          volume.gain.value = 0;
          volume.gain.setTargetAtTime(1, ac.currentTime, seconds / 4);
          active = { source, gain: volume.gain };
          if (loop) {
            source.loop = true;
            source.loopStart = from;
            source.loopEnd = to || buffer.duration;
            source.start(0, from);
          } else source.start(0, offset, to - offset);
        } catch (e) {
          if (request === cue) { request = null; fade(seconds); failed?.(name); }
          console.warn('Audio unavailable', name, e);
        }
      }
    };
  }
  // Stream long songs as soon as the first frames arrive. Keep the previous
  // song until playback starts and use the buffered AAC if media playback fails.
  let playing, pending, requested;
  const backup = channel(dialogue, name => {
    if (requested !== name) return;
    setTimeout(() => {
      if (requested === name && !playing && !pending) backup.play(name);
    }, 4000);
  });
  function release(track) {
    clearTimeout(track.timeout);
    track.audio.onwaiting = track.audio.onplaying = track.audio.onerror = null;
    track.audio.pause();
    track.audio.removeAttribute('src');
    track.audio.load();
    track.node.disconnect();
    track.volume.disconnect();
  }
  function fadeSong(seconds) {
    backup.stop(seconds);
    const old = playing;
    if (!old) return;
    playing = null;
    old.volume.gain.setTargetAtTime(0, ac.currentTime, seconds / 4);
    setTimeout(() => release(old), seconds * 1000);
  }
  const music = {
    stop(seconds = .4) {
      requested = null;
      if (pending) { release(pending); pending = null; }
      fadeSong(seconds);
    },
    async play(name) {
      if (requested === name) return;
      requested = name;
      if (pending) release(pending);
      pending = null;
      if (playing?.name === name) return;
      const audio = new Audio('audio/' + name + '.mp3');
      audio.loop = true;
      const node = ac.createMediaElementSource(audio), volume = ac.createGain();
      volume.gain.value = 0;
      node.connect(volume).connect(dialogue);
      const next = pending = { name, audio, node, volume };
      const fallback = () => {
        if (pending !== next && playing !== next) return;
        if (pending === next) pending = null;
        if (playing === next) playing = null;
        release(next);
        if (requested !== name) return;
        fadeSong(.6);
        backup.play(name);
      };
      audio.onerror = fallback;
      audio.onwaiting = () => {
        clearTimeout(next.timeout);
        next.timeout = setTimeout(fallback, 12000);
      };
      audio.onplaying = () => clearTimeout(next.timeout);
      audio.onwaiting();
      try {
        await audio.play();
        if (pending !== next) return;
        pending = null;
        fadeSong(1.5);
        playing = next;
        volume.gain.setTargetAtTime(1, ac.currentTime, .28);
      } catch { fallback(); }
    }
  };
  const air = channel(levels.ambience), fx = channel(levels.effects);
  // Same order and offsets as the loop bank appended by mix.py.
  const beds = ['field', 'night', 'sand', 'battle', 'snow', 'marsh', 'woods'];
  let region;
  function bed(next) {
    if (region === next) return;
    region = next;
    air.stop(1);
    if (next) {
      const start = 106 + beds.indexOf(next)*16;
      air.play('ambience', start, start + 16, true, 1);
    }
  }
  return {
    levels, music, bed,
    duck(on) { dialogue.gain.setTargetAtTime(on ? .38 : 1, ac.currentTime, on ? .12 : .45); },
    landscape(x, z) {
      const [snow, sand, woods, marsh] = climate(x, z);
      bed(marsh > .5 ? 'marsh' : snow > .5 ? 'snow' : sand > .5 ? 'sand' :
        woods > .5 ? 'woods' : Math.hypot(x,z) < 320 ? null : 'field');
    },
    effect(from, length) { fx.play('effects', from, from + length, false, .03); },
    film(from, to) {
      bed(null);
      air.play('ambience', from, to, false, .25);
      fx.play('effects', from, to, false, .08);
    },
    stopFilm() { air.stop(.25); fx.stop(.15); },
    stop(seconds) { region = null; for (const c of [music, air, fx]) c.stop(seconds); }
  };
}
