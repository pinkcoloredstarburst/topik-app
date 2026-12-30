// Korean speech through the phone's own voices.
const synth = window.speechSynthesis;

function koreanVoices() {
  if (!synth) return [];
  return synth.getVoices().filter(v => /^ko/i.test(v.lang));
}

// speaker 0 and 1 use different voices when the phone has them, otherwise a different pitch.
function speak(text, { speaker = 0, rate = 0.9, queue = false } = {}) {
  return new Promise(resolve => {
    if (!synth) return resolve("unsupported");
    if (!queue) synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const voices = koreanVoices();
    u.lang = "ko-KR";
    u.rate = rate;
    if (voices.length) u.voice = voices[speaker % voices.length];
    if (speaker && voices.length < 2) u.pitch = 0.6;
    u.onend = () => resolve("ended");
    u.onerror = e => resolve("error: " + e.error);
    synth.speak(u);
  });
}

export { speak, koreanVoices };
