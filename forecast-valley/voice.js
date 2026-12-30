// Reads aloud in the most natural voice this computer has. Only voices on the computer are used, so no words are sent anywhere.
const GOOD = [/^(ava|zoe|serena|allison|samantha|matilda|jamie)\b.*(premium|enhanced)/i, /(premium|enhanced|natural)/i, /^samantha/i, /^(ava|serena|allison|zoe)\b/i, /^(moira|karen|tessa)/i, /\b(jenny|aria|sonia|libby|hazel|zira)\b/i];
/** The best English voice in a list, or undefined to let the browser choose. */
export function best(voices) {
  const here = voices.filter((v) => /^en\b/i.test(v.lang) && v.localService);
  for (const kind of GOOD) { const v = here.find((x) => kind.test(x.name)); if (v) return v; }
}
/** One line of speech, a little slower than usual. Speak it with speechSynthesis.speak(). */
export function speech(text) {
  const u = new SpeechSynthesisUtterance(text), voice = best(speechSynthesis.getVoices());
  if (voice) { u.voice = voice; u.lang = voice.lang; } u.rate = 0.9; u.pitch = 1; return u;
}
globalThis.speechSynthesis?.getVoices(); // browsers load the list only after it is first asked for
