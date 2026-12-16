import { climate } from './biomes.js?v=1797425832';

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

  function channel(output) {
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
          if (request === cue) fade(seconds);
          console.warn('Audio unavailable', name, e);
        }
      }
    };
  }
  const music = channel(dialogue), air = channel(levels.ambience), fx = channel(levels.effects);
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
