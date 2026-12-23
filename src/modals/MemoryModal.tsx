import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AudioLines, Film, FlipHorizontal2, Images, Orbit, Star, X } from 'lucide-react';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import { GlassDialog, GlassDialogContent, GlassDialogTitle } from '@/components/liquid-glass/glass-dialog';
import { importMedia, mediaLimits, resolveMedia } from '@/lib/mediaStore';
import { newId, ShareError, type SharedMediaRef, type SharedOrnament } from '@/state/shareContract';
import '@/styles/memory-modal.css';

interface Props {
  item?: SharedOrnament;
  readOnly: boolean;
  guest: boolean;
  onSave: (item: SharedOrnament, guestName: string) => void;
  onRemove: () => void;
  onClose: () => void;
  onMove: () => void;
}

type MediaKind = SharedMediaRef['kind'];
type MemoryKind = Exclude<SharedOrnament['kind'], 'gift' | 'ornament'>;
const kinds = {
  'engraved-star': { name: '刻字星星', label: '星星', icon: Star, media: null },
  'photo-memory': { name: '拍立得', label: '拍立得', icon: Images, media: 'photo' },
  'crystal-photo': { name: '水晶球', label: '水晶球', icon: Orbit, media: 'photo' },
  'audio-memory': { name: '语音祝福', label: '语音', icon: AudioLines, media: 'audio' },
  'video-memory': { name: '短视频', label: '短视频', icon: Film, media: 'video' }
} as const;
const files = {
  photo: { name: '照片', accept: 'image/jpeg,image/png,image/webp,image/avif', formats: 'JPG、PNG、WebP、AVIF' },
  audio: { name: '音频', accept: 'audio/webm,audio/ogg,audio/mpeg,audio/mp4,audio/wav,audio/x-wav,audio/aac', formats: 'MP3、M4A、WAV、AAC、OGG、WebM' },
  video: { name: '视频', accept: 'video/mp4,video/webm,video/quicktime', formats: 'MP4、WebM、MOV' }
};

interface Attachment {
  ref: SharedMediaRef;
  url: string;
  image?: HTMLImageElement;
}

async function openAttachment(ref: SharedMediaRef): Promise<Attachment> {
  const url = await resolveMedia(ref);
  if (ref.kind !== 'photo') return { ref, url };
  const image = new Image();
  image.src = url;
  await image.decode();
  return { ref, url, image };
}

// Check newly selected files without starting playback or requesting capture.
function checkRecording(url: string, kind: 'audio' | 'video') {
  return new Promise<void>((resolve, reject) => {
    const player = document.createElement(kind);
    const timeout = window.setTimeout(() => finish(false), 12000);
    function finish(valid: boolean) {
      window.clearTimeout(timeout);
      player.onloadedmetadata = player.onerror = null;
      player.removeAttribute('src');
      player.load();
      if (valid) resolve();
      else reject(new ShareError('INVALID_MEDIA', '无法读取这段' + files[kind].name + '，请换一个文件。'));
    }
    player.preload = 'metadata';
    player.onloadedmetadata = () => finish(!(player instanceof HTMLVideoElement) || player.videoWidth > 0);
    player.onerror = () => finish(false);
    player.src = url;
  });
}

// Bake the selected square into new photos so sharing doesn't expose the discarded edges.
async function cropPhoto(image: HTMLImageElement, position: number) {
  const { naturalWidth: width, naturalHeight: height } = image;
  const side = Math.min(width, height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = Math.min(side, 2048);
  const context = canvas.getContext('2d');
  if (!context) throw new Error();
  context.drawImage(image, (width - side) * position / 100, (height - side) * position / 100,
    side, side, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', 0.94));
  if (!blob) throw new Error();
  return importMedia(new File([blob], 'photo', { type: blob.type }), 'photo');
}

function Player({ file }: { file: Attachment }) {
  const [failed, setFailed] = useState(false);
  const props = { src: file.url, controls: true, preload: 'none', onError: () => setFailed(true) };
  return <>
    {file.ref.kind === 'video' ? <video {...props} playsInline aria-label="短视频" /> : <audio {...props} aria-label="语音祝福" />}
    {failed && <p role="alert">播放失败，请换用支持该格式的浏览器。</p>}
  </>;
}

function Print({ item, file }: { item: SharedOrnament; file: Attachment }) {
  const [back, setBack] = useState(false);
  return (
    <button type="button" className="memory-print" aria-pressed={back} onClick={() => setBack(!back)}>
      <span className="memory-paper font-serif-luxury">
        <span className="memory-front" aria-hidden={back}>
          <img src={file.url} alt={item.title || '拍立得'} />
          {item.title}
        </span>
        <span className="memory-back" aria-hidden={!back}>
          {item.note || item.title || '圣诞快乐'}
          {item.caption && <span>—— {item.caption}</span>}
        </span>
      </span>
      <span className="memory-flip"><FlipHorizontal2 size={16} />{back ? '翻回正面' : '翻看留言'}</span>
    </button>
  );
}

function StarPrint({ title }: { title: string }) {
  return <span className="memory-star font-serif-luxury" aria-hidden="true">
    <span>{Array.from(title.trim() || '愿').slice(0, 8).join('')}</span>
  </span>;
}

function Reader({ item, kind, editable, onMove, onRemove, edit }: {
  item: SharedOrnament;
  kind: MemoryKind;
  editable: boolean;
  onMove: () => void;
  onRemove: () => void;
  edit: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [file, setFile] = useState<Attachment>();
  const [failed, setFailed] = useState(false);
  const media = kinds[kind].media;
  useEffect(() => {
    if (!item.media || item.media.kind !== media) return;
    let active = true;
    openAttachment(item.media).then(result => {
      if (active) setFile(result);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [item.media, media]);

  if (confirming) return (
    <div className="memory-body luxury-scroll">
      <p role="alert">从树上移除「{item.title || kinds[kind].name}」和它的留言？</p>
      <div className="memory-actions">
        <button type="button" autoFocus onClick={() => setConfirming(false)}>取消</button>
        <GlassButton material="tinted" className="bg-[#962838] !text-white" onClick={onRemove}>确认移除</GlassButton>
      </div>
    </div>
  );

  const polaroid = kind === 'photo-memory' && file;
  return <>
    <div className="memory-body memory-reading luxury-scroll">
      {!media && <StarPrint title={item.title ?? ''} />}
      {media && !file && (
        <p role="status">{!item.media ? '这份回忆没有附带' + files[media].name + '。'
          : failed || item.media.kind !== media ? '无法读取这份' + files[media].name + '。' : '正在读取…'}</p>
      )}
      {polaroid && <Print item={item} file={polaroid} />}
      {kind === 'crystal-photo' && file && <span className="memory-crystal"><img src={file.url} alt={item.title || '水晶球照片'} /></span>}
      {file && media !== 'photo' && <Player file={file} />}
      {!polaroid && <>
        <h3 className="font-serif-luxury">{item.title}</h3>
        {item.note && <p>{item.note}</p>}
        {item.caption && <p className="memory-byline">—— {item.caption}</p>}
      </>}
    </div>
    {editable && <div className="memory-actions">
      <button type="button" className="memory-remove" onClick={() => setConfirming(true)}>移除</button>
      <button type="button" onClick={onMove}>换位置</button>
      <GlassButton material="tinted" className="bg-[#e6c280] !text-[#171110]" onClick={edit}>编辑</GlassButton>
    </div>}
  </>;
}

function Editor({ item, guest, initialKind, cancel, onSave }: Pick<Props, 'item' | 'guest' | 'onSave'> & {
  initialKind: MemoryKind;
  cancel: () => void;
}) {
  const [kind, setKind] = useState(initialKind);
  const [title, setTitle] = useState(item?.title ?? '');
  const [note, setNote] = useState(item?.note ?? '');
  const [name, setName] = useState(guest ? item?.caption ?? '' : '');
  const [scale, setScale] = useState(item?.transform.scale ?? 1);
  const [rx, ry, rz] = item?.transform.rotation ?? [0, 0, 0];
  const [angle, setAngle] = useState(rz);
  const [crop, setCrop] = useState(50);
  const [attachments, setAttachments] = useState<Partial<Record<MediaKind, Attachment>>>({});
  const [busy, setBusy] = useState(Boolean(item?.media));
  const [error, setError] = useState('');
  const picker = useRef<HTMLInputElement>(null);
  const active = useRef(true);
  const media = kinds[kind].media;
  const file = media ? attachments[media] : undefined;
  const photo = file?.image;
  const titleLimit = kind === 'engraved-star' ? 8 : 32;
  const degrees = Math.round(angle * 180 / Math.PI);

  useEffect(() => {
    active.current = true;
    let cancelled = false;
    if (item?.media) {
      openAttachment(item.media).then(result => {
        if (!cancelled) setAttachments({ [result.ref.kind]: result });
      }).catch(() => {
        if (!cancelled) setError('原文件无法读取，请重新选择。');
      }).finally(() => { if (!cancelled) setBusy(false); });
    }
    return () => { cancelled = true; active.current = false; };
  }, [item?.media]);

  async function choose(selected: File) {
    if (!media || busy) return;
    setBusy(true);
    setError('');
    try {
      const next = await openAttachment(await importMedia(selected, media));
      if (media !== 'photo') await checkRecording(next.url, media);
      setAttachments(previous => ({ ...previous, [media]: next }));
      if (media === 'photo') setCrop(50);
    } catch (cause) {
      const message = cause instanceof ShareError ? cause.message : '无法读取文件，请重新选择。';
      setError(message + (file ? '已保留上一个文件。' : ''));
    } finally {
      setBusy(false);
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!title.trim() || title.trim().length > titleLimit) {
      setError('请填写 1 至 ' + titleLimit + ' 个字的标题。');
      event.currentTarget.querySelector<HTMLInputElement>('[name=title]')?.focus();
      return;
    }
    if (guest && !name.trim()) {
      setError('请留下你的署名。');
      event.currentTarget.querySelector<HTMLInputElement>('[name=guest]')?.focus();
      return;
    }
    if (media && !file) {
      setError('请先选择' + files[media].name + '。');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const newPhoto = file?.ref.id !== item?.media?.id;
      const ref = photo && photo.naturalWidth !== photo.naturalHeight && (newPhoto || crop !== 50)
        ? await cropPhoto(photo, crop) : file?.ref;
      if (!active.current) return;
      onSave({
        ...item,
        id: item?.id ?? newId('memory'),
        owner: guest ? 'guest' : item?.owner ?? 'host',
        protected: item?.protected ?? false,
        kind, title: title.trim(), note: note.trim(), caption: guest ? name.trim() : item?.caption,
        media: ref,
        transform: { ...item?.transform, scale, rotation: [rx, ry, angle] }
      }, name.trim());
    } catch (cause) {
      setError(cause instanceof ShareError ? cause.message : '暂时无法保存，请重试。');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="memory-form" onSubmit={save} noValidate>
      <div className="memory-body luxury-scroll">
        <div className="memory-kinds" role="group" aria-label="挂件样式">
          {(Object.keys(kinds) as MemoryKind[]).map(value => {
            const { icon: Icon, label, name } = kinds[value];
            return <button type="button" key={value} aria-label={name} aria-pressed={kind === value} disabled={busy}
              onClick={() => { setKind(value); setError(''); }}>
              <Icon size={20} strokeWidth={1.6} />{label}
            </button>;
          })}
        </div>
        {(!media || photo) && <div className="memory-preview">
          <span style={{ transform: 'rotate(' + -angle + 'rad) scale(' + scale + ')' }}>
            {!media ? <StarPrint title={title} /> :
              <span className={kind === 'crystal-photo' ? 'memory-crystal' : 'memory-mini'}>
                <img src={file?.url} alt="裁切预览" style={{ objectPosition: crop + '% ' + crop + '%' }} />
              </span>}
          </span>
        </div>}
        {photo && photo.naturalHeight !== photo.naturalWidth &&
          <label className="memory-crop">{photo.naturalWidth > photo.naturalHeight ? '左右取景' : '上下取景'}
            <input type="range" min="0" max="100" value={crop} onChange={event => setCrop(+event.target.value)} />
          </label>}
        {file && media !== 'photo' && <Player key={file.ref.id} file={file} />}
        {media && <div className="memory-file">
          <input type="file" hidden ref={picker} accept={files[media].accept} aria-label={'选择' + files[media].name}
            onChange={event => {
              const selected = event.target.files?.[0];
              event.target.value = '';
              if (selected) void choose(selected);
            }} />
          <button type="button" disabled={busy} onClick={() => picker.current?.click()}>
            {busy ? '处理中…' : (file ? '重选' : '选择') + files[media].name}
          </button>
          <span>{files[media].formats}，最多 {mediaLimits[media] / 1048576} MB</span>
        </div>}
        <label>{media ? '标题' : '标题 · 星星刻字（最多 8 字）'}
          <input name="title" required maxLength={titleLimit} placeholder={media ? '那年冬天' : '平安喜乐'}
            value={title} onChange={event => { setTitle(event.target.value); setError(''); }} />
        </label>
        <label>{kind === 'photo-memory' ? '背面留言' : '留言'}（选填）
          <textarea rows={2} maxLength={180} value={note} onChange={event => setNote(event.target.value)} />
        </label>
        {guest && <label>署名
          <input name="guest" required maxLength={24} value={name} placeholder="你的名字"
            onChange={event => { setName(event.target.value); setError(''); }} />
        </label>}
        <div className="memory-adjust">
          <label>大小 <output>{Math.round(scale * 100)}%</output>
            <input type="range" min="70" max="130" step="5" value={Math.round(scale * 100)}
              onChange={event => setScale(+event.target.value / 100)} />
          </label>
          <label>倾角 <output>{degrees}°</output>
            <input type="range" min="-30" max="30" value={degrees}
              onChange={event => setAngle(+event.target.value * Math.PI / 180)} />
          </label>
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="memory-actions">
        <button type="button" onClick={cancel}>取消</button>
        <GlassButton type="submit" material="tinted" className="bg-[#e6c280] !text-[#171110]" disabled={busy}>
          {guest ? '完成合挂' : '挂上树'}
        </GlassButton>
      </div>
    </form>
  );
}

function MemoryDialog({ item, readOnly, guest, onSave, onRemove, onClose, onMove }: Props) {
  const [editing, setEditing] = useState(!item);
  const editable = !readOnly && !item?.protected && (!guest || !item || item.owner === 'guest');
  const kind = item?.kind ?? 'engraved-star';
  if (kind === 'gift' || kind === 'ornament' || (!item && !editable)) return null;
  const showEditor = editable && editing;
  return (
    <GlassDialog open onOpenChange={open => { if (!open) onClose(); }}>
      <GlassDialogContent className="cabin-modal-surface memory-modal" tint={0.78} blur={14}>
        <header>
          <GlassDialogTitle className="font-serif-luxury">
            {showEditor ? item ? '编辑回忆' : '挂一份回忆' : kinds[kind].name}
          </GlassDialogTitle>
          <button type="button" aria-label="关闭" onClick={onClose}><X size={19} /></button>
        </header>
        {showEditor ? <Editor item={item} guest={guest} initialKind={kind} onSave={onSave}
          cancel={item ? () => setEditing(false) : onClose} /> :
          item && <Reader item={item} kind={kind} editable={editable} onRemove={onRemove}
            onMove={onMove} edit={() => setEditing(true)} />}
      </GlassDialogContent>
    </GlassDialog>
  );
}

export default function MemoryModal(props: Props) {
  return <MemoryDialog key={props.item?.id ?? 'new'} {...props} />;
}
