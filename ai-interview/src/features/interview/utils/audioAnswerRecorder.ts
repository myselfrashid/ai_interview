export async function blobToBase64(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export class AudioAnswerRecorder {
  private recorder: MediaRecorder | null = null;
  private recordingStream: MediaStream | null = null;
  private chunks: Blob[] = [];

  start(stream: MediaStream): void {
    if (this.recorder && this.recorder.state !== "inactive") {
      return;
    }

    this.chunks = [];
    const audioTracks = stream.getAudioTracks();
    if (audioTracks.length === 0) {
      throw new Error("No microphone track is available for recording.");
    }

    this.recordingStream = new MediaStream(audioTracks);
    const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
      ? "audio/webm;codecs=opus"
      : "audio/webm";

    this.recorder = new MediaRecorder(this.recordingStream, { mimeType });
    this.recorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        this.chunks.push(event.data);
      }
    };
    this.recorder.start();
  }

  async stop(): Promise<Blob> {
    const recorder = this.recorder;
    if (!recorder || recorder.state === "inactive") {
      return new Blob([], { type: "audio/webm" });
    }

    return new Promise<Blob>((resolve) => {
      const onStop = () => {
        recorder.removeEventListener("stop", onStop);
        const result = new Blob(this.chunks, { type: recorder.mimeType || "audio/webm" });
        this.chunks = [];
        this.recorder = null;
        this.recordingStream = null;
        resolve(result);
      };

      recorder.addEventListener("stop", onStop);
      recorder.requestData();
      recorder.stop();
    });
  }

  cancel(): void {
    const recorder = this.recorder;
    if (!recorder) {
      return;
    }

    if (recorder.state !== "inactive") {
      recorder.stop();
    }
    this.recorder = null;
    this.recordingStream = null;
    this.chunks = [];
  }

  isRecording(): boolean {
    return this.recorder?.state === "recording";
  }
}
