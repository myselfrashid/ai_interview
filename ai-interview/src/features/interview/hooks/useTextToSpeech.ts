"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type UseTextToSpeechResult = {
  isSpeaking: boolean;
  error: string | null;
  speak: (text: string) => Promise<void>;
  stop: () => void;
};

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

function getSpeechSynthesis(): SpeechSynthesis | null {
  if (!isBrowser() || !window.speechSynthesis) {
    return null;
  }
  return window.speechSynthesis;
}

export function useTextToSpeech(): UseTextToSpeechResult {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const speakPromiseRef = useRef<{
    resolve: () => void;
    reject: (reason: Error) => void;
  } | null>(null);

  const stop = useCallback(() => {
    const synthesis = getSpeechSynthesis();
    if (synthesis) {
      synthesis.cancel();
    }
    utteranceRef.current = null;
    setIsSpeaking(false);

    if (speakPromiseRef.current) {
      speakPromiseRef.current.resolve();
      speakPromiseRef.current = null;
    }
  }, []);

  const speak = useCallback(
    async (text: string): Promise<void> => {
      const trimmed = text.trim();
      if (!trimmed) {
        return;
      }

      const synthesis = getSpeechSynthesis();
      if (!synthesis) {
        const msg = "Speech synthesis is not supported in this browser.";
        setError(msg);
        throw new Error(msg);
      }

      stop();
      setError(null);

      return new Promise<void>((resolve, reject) => {
        const utterance = new SpeechSynthesisUtterance(trimmed);
        utteranceRef.current = utterance;
        speakPromiseRef.current = { resolve, reject };

        utterance.onstart = () => {
          setIsSpeaking(true);
        };

        utterance.onend = () => {
          utteranceRef.current = null;
          setIsSpeaking(false);
          speakPromiseRef.current = null;
          resolve();
        };

        utterance.onerror = (event) => {
          utteranceRef.current = null;
          setIsSpeaking(false);
          speakPromiseRef.current = null;

          if (event.error === "canceled") {
            resolve();
            return;
          }

          const msg = event.error
            ? `Speech synthesis error: ${event.error}`
            : "Speech synthesis failed.";
          setError(msg);
          reject(new Error(msg));
        };

        synthesis.speak(utterance);
      });
    },
    [stop],
  );

  useEffect(() => {
    return () => {
      stop();
    };
  }, [stop]);

  return {
    isSpeaking,
    error,
    speak,
    stop,
  };
}
