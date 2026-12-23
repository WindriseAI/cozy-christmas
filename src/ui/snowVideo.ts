// A six-second, silent VP8 clip fits in a single WebM cluster with millisecond
// timecodes. Fixed-width EBML sizes keep this writer independent of wall time.
const fps = 24;
const seconds = 6;

function uint(value: number, width: number) {
  const bytes = new Uint8Array(width);
  for (let index = width - 1; index >= 0; index--) {
    bytes[index] = value & 255;
    value >>>= 8;
  }
  return bytes;
}

function element(id: number, ...parts: BlobPart[]) {
  const payload = new Blob(parts);
  if (payload.size >= 0x0fffffff) throw new Error('视频过大');
  const tag = uint(id, Math.ceil((32 - Math.clz32(id)) / 8));
  return new Blob([tag, uint(0x10000000 + payload.size, 4), payload]);
}

function webm(width: number, height: number, blocks: Blob[]) {
  const header = element(0x1a45dfa3,
    element(0x4282, 'webm'), element(0x4287, uint(2, 1)), element(0x4285, uint(2, 1)));
  const duration = new DataView(new ArrayBuffer(8));
  duration.setFloat64(0, seconds * 1000);
  const info = element(0x1549a966,
    element(0x2ad7b1, uint(1000000, 3)), element(0x4489, duration),
    element(0x4d80, 'Northstar'), element(0x5741, 'Northstar'));
  const video = element(0xe0, element(0xb0, uint(width, 2)), element(0xba, uint(height, 2)));
  const track = element(0xae,
    element(0xd7, uint(1, 1)), element(0x73c5, uint(1, 1)), element(0x83, uint(1, 1)),
    element(0x86, 'V_VP8'), element(0x23e383, uint(Math.round(1e9 / fps), 4)), video);
  const cluster = element(0x1f43b675, element(0xe7, uint(0, 1)), ...blocks);
  const segment = element(0x18538067, info, element(0x1654ae6b, track), cluster);
  return new File([header, segment], '北境星光-落雪.webm', { type: 'video/webm' });
}

// Render every frame on a fixed timeline even if a slow GPU skips browser paints.
export async function encodeSnow(canvas: HTMLCanvasElement, draw: (time: number) => void, signal: AbortSignal) {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return;
  const { width, height } = canvas;
  const config: VideoEncoderConfig = { codec: 'vp8', width, height, bitrate: 6000000, framerate: fps };
  if (!(await VideoEncoder.isConfigSupported(config)).supported) return;
  signal.throwIfAborted();
  const blocks: Blob[] = [];
  let failure: DOMException | undefined;
  const encoder = new VideoEncoder({
    output(chunk) {
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      const time = Math.round(chunk.timestamp / 1000);
      const flags = chunk.type === 'key' ? 0x80 : 0;
      blocks.push(element(0xa3, new Uint8Array([0x81, time >> 8, time & 255, flags]), data));
    },
    error(error) { failure = error; }
  });
  const close = () => { if (encoder.state !== 'closed') encoder.close(); };
  signal.addEventListener('abort', close, { once: true });
  try {
    encoder.configure(config);
    for (let index = 0; index < fps * seconds; index++) {
      signal.throwIfAborted();
      if (failure) throw failure;
      draw(index / fps);
      const timestamp = Math.round(index * 1e6 / fps);
      const frame = new VideoFrame(canvas, {
        timestamp, duration: Math.round((index + 1) * 1e6 / fps) - timestamp
      });
      try {
        encoder.encode(frame, { keyFrame: index % fps === 0 });
      } finally {
        frame.close();
      }
      // Bound queued frames and yield to the cancel button between batches.
      if ((index + 1) % 6 === 0) {
        await new Promise(resolve => setTimeout(resolve, 0));
        signal.throwIfAborted();
        if (encoder.encodeQueueSize >= 6 || (index + 1) % fps === 0) await encoder.flush();
      }
    }
    if (blocks.length !== fps * seconds) throw new Error('视频帧不完整');
    return webm(width, height, blocks);
  } finally {
    signal.removeEventListener('abort', close);
    close();
  }
}
