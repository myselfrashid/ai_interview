"use client";

import { unlockInterviewAudio } from "@/lib/interview-audio-unlock";
import { useCallback, useRef, useState } from "react";

export async function fetchSpeechBlob(text: string): Promise<Blob> {
    const trimmed = text.trim();
    if (!trimmed) {
        throw new Error("Text is required");
    }

    const res = await fetch("/api/speech", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: trimmed }),
    });

    if (!res.ok) {
        let message = "Failed to generate speech";
        try {
            const data = (await res.json()) as { error?: string };
            if (data.error) {
                message = data.error;
            }
        } catch {
            // ignore
        }
        throw new Error(message);
    }

    return res.blob();
}

/** Plays an audio blob. Revokes the object URL when playback ends or fails. */
export function playSpeechBlob(blob: Blob): Promise<void> {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(blob);
        const audio = new Audio();
        audio.src = url;

        const cleanup = () => {
            audio.onended = null;
            audio.onerror = null;
            URL.revokeObjectURL(url);
        };

        audio.onended = () => {
            cleanup();
            resolve();
        };

        audio.onerror = () => {
            cleanup();
            reject(new Error("Audio playback failed"));
        };

        void audio.play().catch((err: unknown) => {
            cleanup();
            reject(err);
        });
    });
}

export function useSpeech() {
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const objectUrlRef = useRef<string | null>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const cancel = useCallback(() => {
        const a = audioRef.current;
        if (a) {
            a.pause();
            a.removeAttribute("src");
            a.load();
        }
        audioRef.current = null;

        if (objectUrlRef.current) {
            URL.revokeObjectURL(objectUrlRef.current);
            objectUrlRef.current = null;
        }
        setIsPlaying(false);
    }, []);

    const speak = useCallback(
        async (text: string) => {
            cancel();
            setError(null);

            try {
                const blob = await fetchSpeechBlob(text);
                const url = URL.createObjectURL(blob);
                objectUrlRef.current = url;

                const audio = new Audio();
                audio.src = url;
                audioRef.current = audio;

                await unlockInterviewAudio();

                await new Promise<void>((resolve, reject) => {
                    audio.onended = () => resolve();
                    audio.onerror = () => reject(new Error("Playback error"));

                    void audio
                        .play()
                        .then(() => {
                            setIsPlaying(true);
                        })
                        .catch(reject);
                });
            } catch (e: unknown) {
                const msg =
                    e instanceof DOMException && e.name === "NotAllowedError"
                        ? "Playback was blocked (autoplay). Interact with the page (e.g. click a button), then try again."
                        : e instanceof Error
                          ? e.message
                          : "Speech failed";
                setError(msg);
                throw e;
            } finally {
                cancel();
            }
        },
        [cancel],
    );

    return {
        speak,
        cancel,
        isPlaying,
        error,
        /** Current playback element for waveform analyser wiring */
        playbackAudio: audioRef.current,
        getPlaybackAudio: () => audioRef.current,
    };
}
