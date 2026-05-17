let audioContext: AudioContext | null = null;

function getAudioContextCtor(): typeof AudioContext | null {
  if (typeof window === "undefined") {
    return null;
  }
  return (
    window.AudioContext ??
    (window as Window & { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext ??
    null
  );
}

export function getInterviewAudioContext(): AudioContext | null {
  return audioContext;
}

function getOrCreateContext(): AudioContext | null {
  const Ctor = getAudioContextCtor();
  if (!Ctor) {
    return null;
  }
  if (!audioContext || audioContext.state === "closed") {
    audioContext = new Ctor();
  }
  return audioContext;
}

/** Call from a user gesture (e.g. Continue) before media / AudioContext use. */
export async function unlockInterviewAudio(): Promise<void> {
  const ctx = getOrCreateContext();
  if (!ctx) {
    return;
  }
  if (ctx.state === "suspended") {
    await ctx.resume();
  }
}

export function closeInterviewAudioContext(): void {
  if (audioContext && audioContext.state !== "closed") {
    void audioContext.close();
  }
  audioContext = null;
}
