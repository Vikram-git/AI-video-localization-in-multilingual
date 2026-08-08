import { useEffect, useRef } from "react";

const SAMPLE_RATE = 16000;
const CHUNK_SAMPLES = SAMPLE_RATE * 2;

function encodeWav(float32: Float32Array, sampleRate: number): ArrayBuffer {
  const buffer = new ArrayBuffer(44 + float32.length * 2);
  const view = new DataView(buffer);
  const writeString = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i += 1) view.setUint8(offset + i, s.charCodeAt(i));
  };
  writeString(0, "RIFF");
  view.setUint32(4, 36 + float32.length * 2, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, float32.length * 2, true);
  let offset = 44;
  for (let i = 0; i < float32.length; i += 1) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }
  return buffer;
}

export function useAudioCapture(stream: MediaStream | null, onChunk: (wavBuffer: ArrayBuffer) => void, enabled: boolean) {
  const contextRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const workletRef = useRef<AudioWorkletNode | null>(null);

  useEffect(() => {
    if (!stream || !enabled) return;

    let cancelled = false;

    const init = async () => {
      const ctx = new AudioContext({ sampleRate: SAMPLE_RATE });
      contextRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      sourceRef.current = source;
      const processorCode = `
        class ChunkProcessor extends AudioWorkletProcessor {
          constructor() {
            super();
            this._buffer = [];
            this._count = 0;
            this._chunkSize = ${CHUNK_SAMPLES};
          }
          process(inputs) {
            const input = inputs[0][0];
            if (!input) return true;
            for (let i = 0; i < input.length; i++) this._buffer.push(input[i]);
            this._count += input.length;
            if (this._count >= this._chunkSize) {
              const out = this._buffer.splice(0, this._chunkSize);
              this._count -= this._chunkSize;
              this.port.postMessage(new Float32Array(out));
            }
            return true;
          }
        }
        registerProcessor("chunk-processor", ChunkProcessor);
      `;
      const blob = new Blob([processorCode], { type: "application/javascript" });
      const url = URL.createObjectURL(blob);
      try {
        await ctx.audioWorklet.addModule(url);
      } finally {
        URL.revokeObjectURL(url);
      }
      if (cancelled) return;
      const node = new AudioWorkletNode(ctx, "chunk-processor");
      workletRef.current = node;
      node.port.onmessage = (event) => {
        const chunk = event.data as Float32Array;
        onChunk(encodeWav(chunk, SAMPLE_RATE));
      };
      source.connect(node);
      node.connect(ctx.destination);
    };

    void init();
    return () => {
      cancelled = true;
      try {
        workletRef.current?.disconnect();
        sourceRef.current?.disconnect();
      } catch {
        // no-op
      }
      void contextRef.current?.close();
      workletRef.current = null;
      sourceRef.current = null;
      contextRef.current = null;
    };
  }, [stream, enabled, onChunk]);
}
