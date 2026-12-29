import recordings from "./recordings.json";

// Only public, fixed scripts have URLs. Family data stays on the device.
export const trackURL = (id) => "/static/voice/" + id + ".mp3";
export function recording(text) {
  const key = text.trim().replace(/’/g, "'");
  return Object.prototype.hasOwnProperty.call(recordings, key)
    ? recordings[key]
    : null;
}

let active, context, lastTrack;
export function stopVoice() {
  active?.();
}
export function takeFocus(element) {
  stopVoice();
  document.querySelectorAll("video, audio").forEach((player) => {
    if (player !== element && !player.paused) player.pause();
  });
}
function audioContext() {
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!context && Context) context = new Context();
  return context;
}

// Prefer high-quality English voices that work without a cloud speech service.
export function chooseVoice(voices) {
  function score(v) {
    const name = v.name;
    return (
      (/natural|enhanced|premium|neural/i.test(name) ? 100 : 0) +
      (/samantha|ava|karen|aria|serena|joanna|zoe|allison|siri/i.test(name)
        ? 20
        : 0) +
      (/^en[-_]US$/i.test(v.lang) ? 8 : 0) +
      (v.default ? 1 : 0) -
      (/compact|espeak|festival|fred| novelty|zarvox|trinoids/i.test(name)
        ? 80
        : 0)
    );
  }
  return voices
    .filter((v) => v.localService && /^en([-_]|$)/i.test(v.lang))
    .sort((a, b) => score(b) - score(a))[0];
}
export function spokenWords(text) {
  return text
    .replace(/\$(\d+)(?:\.(\d{2}))?/g, (_, n, c) => {
      const dollars = n + (+n === 1 ? " dollar" : " dollars");
      const cents = +c + (+c === 1 ? " cent" : " cents");
      return +c ? (+n ? dollars + " and " + cents : cents) : dollars;
    })
    .replace(/(\d+)¢/g, (_, n) => n + (n === "1" ? " cent" : " cents"))
    .replace(/×/g, " times ")
    .replace(/−/g, " minus ")
    .replace(/\+/g, " plus ")
    .replace(/🪙/gu, " one penny ")
    .replace(/KidCapital/g, "Kid Capital")
    .replace(/\s+/g, " ")
    .trim();
}

// Fetch one small chapter, then play only this cue. Web Audio's sample clock
// stops at the exact end even if timers in a background tab are throttled.
export function voice(text, done = () => {}) {
  takeFocus();
  let finished = false,
    source,
    line,
    timer,
    slow,
    controller;
  const synth = window.speechSynthesis;
  function finish(reason) {
    if (finished) return;
    finished = true;
    if (active === finish) active = null;
    clearTimeout(timer);
    clearTimeout(slow);
    controller?.abort();
    if (source) {
      source.onended = null;
      source.stop();
      source.disconnect();
    }
    if (line) {
      line.onend = line.onerror = null;
      synth.cancel();
    }
    done(reason);
  }
  active = finish;
  function local() {
    if (finished) return;
    clearTimeout(slow);
    if (!synth || !window.SpeechSynthesisUtterance)
      return finish("unavailable");
    function speak() {
      if (finished) return;
      const selected = chooseVoice(synth.getVoices());
      if (!selected) return finish("unavailable");
      line = new window.SpeechSynthesisUtterance(spokenWords(text));
      line.voice = selected;
      line.lang = selected.lang;
      line.rate = 0.96;
      line.onend = () => finish("ended");
      line.onerror = () => finish("unavailable");
      synth.speak(line);
    }
    if (synth.getVoices().length) speak();
    else timer = setTimeout(speak, 450);
  }
  async function play() {
    const cue = recording(text);
    if (!cue) return local();
    const ctx = audioContext();
    if (!ctx) return local();
    slow = setTimeout(() => {
      controller?.abort();
      finish("retry");
    }, 12000);
    if (ctx.state !== "running") {
      await Promise.race([
        ctx.resume(),
        new Promise((resolve) => {
          timer = setTimeout(resolve, 700);
        }),
      ]);
      if (finished) return;
      if (ctx.state !== "running") return finish("retry");
    }
    const [file, start, end] = cue;
    let data = lastTrack?.file === file ? lastTrack.data : null;
    if (!data) {
      controller = new AbortController();
      const res = await fetch(trackURL(file), {
        signal: controller.signal,
        credentials: "omit",
      });
      if (!res.ok) throw new Error("Audio unavailable");
      data = await ctx.decodeAudioData(await res.arrayBuffer());
      if (finished) return;
      lastTrack = { file, data };
    }
    clearTimeout(slow);
    if (data.duration < end - 0.1) throw new Error("Incomplete recording");
    source = ctx.createBufferSource();
    source.buffer = data;
    source.connect(ctx.destination);
    source.onended = () => finish("ended");
    source.start(0, start, end - start);
  }
  play().catch(local);
  return finish;
}
