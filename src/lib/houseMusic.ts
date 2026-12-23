import { carols } from './recordings';

interface Song {
  name: string;
  data: string;
}
interface Dedication {
  to: string;
  from: string;
}
interface HouseGift {
  dedication?: Dedication;
  song?: Song;
  track?: number;
}

// Personal audio belongs to this document only. Never place it in a URL or shared storage.
const config = (window as Window & { __CABIN_CONFIG__?: { houseGift?: HouseGift } }).__CABIN_CONFIG__;
const gift = config?.houseGift;
let dedication = { to: gift?.dedication?.to || '', from: gift?.dedication?.from || '' };
let song = gift?.song;
export const customIndex = carols.length;
const savedTrack = gift?.track ?? 0;
let selected = song ? customIndex : carols[savedTrack] ? savedTrack : 0;

export const readDedication = () => ({ ...dedication });
export function writeDedication(value: Dedication) {
  dedication = { ...value };
}
export const selectedTrack = () => selected;
export const uploadedSong = () => song;
export const customMusicName = () => selected === customIndex ? song?.name ?? '' : '';
export function chooseTrack(index: number) {
  selected = index;
}
export function setUpload(value?: Song) {
  song = value;
  if (value) selected = customIndex;
  else if (selected === customIndex) selected = 0;
}
export function houseGift(): HouseGift {
  return { dedication: readDedication(), track: selected, song: selected === customIndex ? song : undefined };
}

const formats: Record<string, string> = {
  mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav',
  ogg: 'audio/ogg', opus: 'audio/ogg', flac: 'audio/flac', webm: 'audio/webm'
};

export async function readSong(file: File): Promise<Song> {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
  const mime = formats[extension];
  if (!mime || !file.size) throw new Error('请选择可播放的音频文件');
  if (file.size > 24 * 1024 * 1024) throw new Error('这首歌超过 24 MB，请换一个小一点的音频文件');
  const data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('读取音乐失败，请重新选择'));
    reader.readAsDataURL(file.slice(0, file.size, mime));
  });
  const probe = new Audio();
  try {
    await new Promise<void>((resolve, reject) => {
      const fail = () => reject(new Error('浏览器无法播放这首歌，请换一个音频文件'));
      const timer = window.setTimeout(fail, 20000);
      probe.onerror = () => { clearTimeout(timer); fail(); };
      probe.oncanplay = () => {
        clearTimeout(timer);
        if (probe.duration > 0) resolve();
        else fail();
      };
      probe.preload = 'auto';
      probe.src = data;
    });
  } finally {
    probe.onerror = probe.oncanplay = null;
    probe.removeAttribute('src');
    probe.load();
  }
  return { name: file.name.replace(/\.[^.]+$/, '').slice(0, 96) || '我的音乐', data };
}
