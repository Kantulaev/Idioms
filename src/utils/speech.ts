export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopSpeaking(): void {
  if (!isSpeechSupported()) return;
  window.speechSynthesis.cancel();
}

export function speakChinese(
  text: string,
  rate = 0.88,
  onEnd?: () => void,
  onError?: () => void
): boolean {
  if (!isSpeechSupported() || !text.trim()) {
    onError?.();
    return false;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'zh-CN';
  utterance.rate = rate;

  const voices = window.speechSynthesis.getVoices();
  const zhVoice =
    voices.find((v) => v.lang === 'zh-CN') ??
    voices.find((v) => v.lang.toLowerCase().startsWith('zh'));
  if (zhVoice) {
    utterance.voice = zhVoice;
  }

  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onError?.();
  window.speechSynthesis.speak(utterance);
  return true;
}
