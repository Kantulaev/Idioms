import { useCallback, useEffect, useState } from 'react';

export function useChineseSpeech() {
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const stop = useCallback(() => {
    if (!supported) return;
    window.speechSynthesis.cancel();
    setSpeakingKey(null);
  }, [supported]);

  const speak = useCallback(
    (text: string, key: string, rate = 0.9) => {
      if (!supported || !text.trim()) return;

      if (speakingKey === key) {
        window.speechSynthesis.cancel();
        setSpeakingKey(null);
        return;
      }

      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'zh-CN';
      utterance.rate = rate;

      const voices = window.speechSynthesis.getVoices();
      const zhVoice =
        voices.find((v) => v.lang === 'zh-CN' && v.localService) ||
        voices.find((v) => v.lang.startsWith('zh-CN')) ||
        voices.find((v) => v.lang.startsWith('zh'));
      if (zhVoice) {
        utterance.voice = zhVoice;
      }

      utterance.onstart = () => setSpeakingKey(key);
      utterance.onend = () => setSpeakingKey(null);
      utterance.onerror = () => setSpeakingKey(null);

      window.speechSynthesis.speak(utterance);
    },
    [supported, speakingKey]
  );

  useEffect(() => {
    return () => {
      if (supported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [supported]);

  return { speak, stop, speakingKey, supported };
}
