/// <reference types="vite/client" />
import '@/styles/deed.css';
import { customMusicName, readDedication, writeDedication } from '@/lib/houseMusic';
import type { FrostCardExportResult } from '@/ui/ViralPoster';
import { carols } from '@/lib/recordings';
import { useEffect, useMemo, useRef, useState } from 'react';
import { snowClip, snowFormat, treeTemplate } from '@/ui/relayExport';
import { Check, Copy, Download, FileCode2, Share2 } from 'lucide-react';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogTitle
} from '@/components/liquid-glass/glass-dialog';
import { toastBus as toast } from '@/lib/toastBus';
import { localOnly, makeCard, portable } from '@/lib/cabinAssets';
import { createInviteState, encodeShare, previewShare, shareCodec } from '@/state/shareCodec';
import type { ChristmasShareState } from '@/state/shareContract';
import {
  buildCabinConfigJs,
  copyTextWithFallback,
  encodeStateToHash,
  saveLocalMeta,
  type CabinState
} from '@/state/cabinState';

interface ShareModalProps {
  state: CabinState;
  lightingIntensity: number;
  snowIntensity: number;
  snapshotDataUrl: string;
  onUpdateMeta: (hostName: string, greeting: string) => void;
  onOpenCustomize: () => void;
  onClose: () => void;
  relay?: ChristmasShareState;
  defaultInvite?: boolean;
}

async function photoFragments(cards: CabinState['polaroids']) {
  const canvas = document.createElement('canvas');
  canvas.width = 360;
  canvas.height = 440;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  let result = '';
  for (const card of cards) {
    if (!card.imageDataUrl) continue;
    const image = new Image();
    image.src = card.imageDataUrl;
    await image.decode();
    ctx.drawImage(image, 0, 0, 360, 440);
    let data = canvas.toDataURL('image/webp', 0.74);
    if (!data.startsWith('data:image/webp')) data = canvas.toDataURL('image/jpeg', 0.68);
    const [type, payload] = data.split(',');
    result += `~${card.slot}.${type.slice(11, -7)}.${payload.replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')}`;
  }
  return result;
}

export default function ShareModal({
  state,
  lightingIntensity,
  snowIntensity,
  snapshotDataUrl,
  onUpdateMeta,
  onClose,
  relay,
  defaultInvite = false
}: ShareModalProps) {
  const [dedication, setDedication] = useState(readDedication);
  const music = customMusicName();
  const [retry, setRetry] = useState(0);
  const photo = useRef<HTMLImageElement | null>(null);

  const updateDedication = (key: 'to' | 'from', value: string) => {
    const next = { ...dedication, [key]: value };
    setDedication(next);
    writeDedication(next);
  };

  const updateMeta = (hostName: string, greeting: string) => {
    onUpdateMeta(hostName, greeting);
    saveLocalMeta(hostName, greeting);
  };

  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sharingImage, setSharingImage] = useState(false);
  const [fragments, setFragments] = useState<string | null>(null);
  const [fragmentsFailed, setFragmentsFailed] = useState(false);

  const hasFrost = state.frostStrokes.length > 0;
  const isCoDrawn =
    typeof state.frostReplySplit === 'number' &&
    state.frostReplySplit > 0 &&
    state.frostReplySplit < state.frostStrokes.length;
  const hasPhotos = state.polaroids.some((p) => p.imageDataUrl);
  const [includePhotos, setIncludePhotos] = useState(false);
  const [includeMedia, setIncludeMedia] = useState(false);
  const [configConsent, setConfigConsent] = useState(false);
  const [preparedFile, setPreparedFile] = useState<{
    tree: ChristmasShareState;
    file: File;
    media: boolean;
    dedication: typeof dedication;
    music: string;
  }>();
  const [shareChoice, setShareChoice] = useState<'card' | 'invite'>(defaultInvite ? 'invite' : 'card');
  const [relayBusy, setRelayBusy] = useState(false);
  const [relayCopied, setRelayCopied] = useState(false);
  const [recording, setRecording] = useState(false);
  const clip = useRef<AbortController | null>(null);
  useEffect(() => () => clip.current?.abort(), []);

  const downloadFile = (file: Blob, name: string) => {
    const anchor = document.createElement('a');
    anchor.href = URL.createObjectURL(file);
    anchor.download = name;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(anchor.href), 30000);
  };

  const recordSnow = async () => {
    if (clip.current) {
      clip.current.abort();
      return;
    }
    const controller = new AbortController();
    clip.current = controller;
    setRecording(true);
    try {
      const file = await snowClip(snapshotDataUrl, controller.signal);
      if (!controller.signal.aborted) downloadFile(file, file.name);
    } catch {
      if (!controller.signal.aborted) toast.error('这个浏览器无法录制，请保存壁纸');
    } finally {
      clip.current = null;
      setRecording(false);
    }
  };

  const canonicalRelay = useMemo(() => {
    if (relay?.mode === 'solo' && shareChoice === 'invite') return createInviteState(relay);
    return relay;
  }, [relay, shareChoice]);
  const relayMode = canonicalRelay?.mode ?? 'solo';
  const invite = relayMode === 'invite';
  const editable = !relay || relay.mode === 'solo';
  const readyFile = preparedFile && preparedFile.tree === canonicalRelay &&
    preparedFile.media === includeMedia && preparedFile.dedication === dedication &&
    preparedFile.music === music ? preparedFile.file : undefined;
  const relayMedia = canonicalRelay?.items.flatMap(item => item.media ? [item.media] : []).filter((media, index, all) => all.findIndex(other => other.id === media.id) === index) ?? [];
  const relayMediaCount = relayMedia.length + (canonicalRelay?.legacy.polaroids.filter(card => Boolean(card.imageDataUrl) && !relayMedia.some(media => media.id === `photo-${card.slot}`)).length ?? 0);
  const relayHasMedia = relayMediaCount > 0 || hasPhotos;
  const relayPreview = canonicalRelay ? previewShare(canonicalRelay, includeMedia) : null;
  const relayPayload = useMemo(() => {
    if (!canonicalRelay || localOnly || portable || (relayHasMedia && !includeMedia)) return '';
    if (includeMedia && relayMedia.some(media => media.bytes > 200000)) return '';
    try {
      return `#c=${encodeShare(canonicalRelay, { includeMedia })}`;
    } catch {
      return '';
    }
  }, [canonicalRelay, includeMedia, relayHasMedia]);
  const relayUrl = relayPayload ? location.href.split('#')[0] + relayPayload : '';

  const hash = useMemo(() => canonicalRelay ? '' : encodeStateToHash(state, lightingIntensity, snowIntensity),
    [canonicalRelay, state, lightingIntensity, snowIntensity]);
  const photosReady = !hasPhotos || (includePhotos && Boolean(fragments) && !fragmentsFailed);
  const legacyUrl =
    portable || !photosReady
      ? ''
      : location.href.split('#')[0] + hash + (includePhotos && fragments ? fragments : '');
  const url = canonicalRelay ? relayUrl : legacyUrl;
  const longLinkWarning = !localOnly && !portable && Boolean(url) && url.length > 4000;
  const canCopyLink = !localOnly && !portable && Boolean(url) && !music;

  useEffect(() => {
    if (!hasPhotos || portable || canonicalRelay) return;
    let cancelled = false;
    setFragmentsFailed(false);
    photoFragments(state.polaroids)
      .then((data) => {
        if (!cancelled) setFragments(data);
      })
      .catch(() => {
        if (!cancelled) {
          setFragments('');
          setFragmentsFailed(true);
          setIncludePhotos(false);
          toast.error('照片压缩失败，请保存互动网页');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [state.polaroids, hasPhotos, canonicalRelay]);

  const request = useMemo(() => ({
    snapshotDataUrl,
    state: canonicalRelay?.legacy ?? state,
    shareUrl: localOnly ? '' : url,
    mode: relayMode,
    dedication: invite ? dedication : undefined,
    includeMedia,
    includePhotos,
    retry
  }), [snapshotDataUrl, canonicalRelay, state, url, relayMode, invite, dedication, includeMedia, includePhotos, retry]);

  const [poster, setPoster] = useState<{ request: typeof request; card: FrostCardExportResult }>();
  const [failure, setFailure] = useState<typeof request>();
  const failed = failure === request;
  const current = poster?.request === request ? poster.card : undefined;
  const preview = !failed && poster && poster.request.mode === request.mode &&
    poster.request.snapshotDataUrl === request.snapshotDataUrl &&
    poster.request.includeMedia === includeMedia && poster.request.includePhotos === includePhotos
    ? poster.card : undefined;
  const posterUrl = current?.url;
  const posterBlob = current?.blob;
  const posterFileName = current?.fileName ?? '圣诞贺卡.jpg';
  const canShareImage = useMemo(() => {
    if (!preview?.blob || !navigator.share || !navigator.canShare) return false;
    try {
      return navigator.canShare({ files: [new File([preview.blob], preview.fileName, { type: 'image/jpeg' })] });
    } catch {
      return false;
    }
  }, [preview]);

  const firstRenderRef = useRef(true);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const delay = firstRenderRef.current ? 0 : 120;
    firstRenderRef.current = false;
    const timer = window.setTimeout(async () => {
      try {
        const { generateFrostCardResult } = await import('@/ui/ViralPoster');
        if (signal.aborted) return;
        if (!photo.current || photo.current.getAttribute('src') !== request.snapshotDataUrl) {
          photo.current = new Image();
          photo.current.src = request.snapshotDataUrl;
        }
        const card = await generateFrostCardResult(photo.current, request.shareUrl, request.state, {
          dedication: request.dedication,
          joined: request.mode === 'joined',
          signal
        });
        if (signal.aborted) {
          URL.revokeObjectURL(card.url);
          return;
        }
        setPoster({ request, card });
      } catch {
        if (!signal.aborted) setFailure(request);
      }
    }, delay);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [request]);

  useEffect(() => () => {
    if (poster?.card.url.startsWith('blob:')) URL.revokeObjectURL(poster.card.url);
  }, [poster]);

  const handleCopy = async () => {
    if (!url) return;
    if (!(await copyTextWithFallback(url))) {
      toast.error('复制失败，请直接保存贺卡图或互动网页');
      return;
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2500);
    if (localOnly) {
      toast.success('已复制本机预览链接（仅限本机自测，朋友无法打开）');
    } else if (hasPhotos && !includePhotos) {
      toast.success('已复制链接（不含自定义照片；带照片请勾选或保存互动网页）');
    } else if (isCoDrawn) {
      toast.success('已复制霜窗合画链接，朋友打开可直接重播合画');
    } else if (hasFrost) {
      toast.success('已复制霜窗链接，朋友打开可看笔迹并回一笔');
    } else {
      toast.success('已复制分享链接，直接发给微信或好友即可打开');
    }
  };

  const handleShareLink = async () => {
    if (!url || localOnly || !('share' in navigator)) return;
    try {
      await navigator.share({
        title: state.hostName,
        text: isCoDrawn
          ? `${state.greeting}（霜窗合画已完成）`
          : hasFrost
            ? `${state.greeting}（打开霜窗看我的笔迹，再补一笔）`
            : state.greeting,
        url
      });
      toast.success(hasPhotos && !includePhotos ? '链接已交由系统分享（未附自定义照片）' : '已调起系统分享');
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      toast.error('系统分享未完成，请改用复制链接或保存贺卡图');
    }
  };

  const ensureMediaConsent = () => {
    if (!relayHasMedia || includeMedia) return true;
    toast.info('请先勾选「包含媒体记忆」，确认后再生成分享内容。');
    return false;
  };

  const handleRelayCopy = async () => {
    if (!canonicalRelay || localOnly || !relayUrl || !ensureMediaConsent()) return;
    if (!(await copyTextWithFallback(relayUrl))) {
      toast.error('复制失败，请保存互动网页或贺卡图');
      return;
    }
    setRelayCopied(true);
    window.setTimeout(() => setRelayCopied(false), 2500);
    toast.success(
      relayMode === 'invite'
        ? '邀请链接已复制，朋友点开即可一起装饰'
        : relayMode === 'joined'
          ? '合挂链接已复制，发回给对方即可打开'
          : '分享链接已复制，发给微信好友即可直接打开'
    );
  };

  const handleRelayExport = async (template = false, native = false) => {
    if (!canonicalRelay || (!template && !ensureMediaConsent())) return;
    setRelayBusy(true);
    try {
      if (native && readyFile) {
        await navigator.share({ files: [readyFile], title: canonicalRelay.host.name });
        return;
      }
      const file = template ? await treeTemplate(canonicalRelay) : await shareCodec.exportStandalone(canonicalRelay, {
        includeMedia,
        title: relayMode === 'joined' ? '北境星光-双人合挂.html' : relayMode === 'invite' ? '北境星光-一起装饰邀请.html' : '北境星光-互动圣诞树.html'
      });
      if (native && file instanceof File && navigator.canShare?.({ files: [file] })) {
        setPreparedFile({ tree: canonicalRelay, file, media: includeMedia, dedication, music });
        return;
      }
      downloadFile(file, file instanceof File ? file.name : '北境星光-互动圣诞树.html');
      if (native) {
        toast.info('系统不支持分享网页文件，已改为下载');
        return;
      }
      toast.success(
        template
          ? '已保存同款模板，打开就能重新装饰'
          : '已保存离线网页，发给微信好友后请用浏览器打开'
      );
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      toast.error(native ? '系统分享未完成，请保存网页后发送' : error instanceof Error ? error.message : '互动网页打包失败，请保存贺卡图');
    } finally {
      setRelayBusy(false);
    }
  };

  const handleRelaySystemShare = async () => {
    if (!canonicalRelay || localOnly || !relayUrl || !('share' in navigator) || !ensureMediaConsent()) return;
    try {
      await navigator.share({ title: canonicalRelay.host.name, text: canonicalRelay.greeting, url: relayUrl });
      toast.success('分享链接已交由系统发送');
    } catch (error) {
      if ((error as Error)?.name !== 'AbortError') toast.error('系统分享未完成，请改用复制分享链接');
    }
  };

  const imageName = invite ? '圣诞房产证' : isCoDrawn ? '霜窗合画' : hasFrost ? '霜窗贺卡' : '圣诞贺卡';
  const handleShareImageFile = async () => {
    if (!posterBlob || posterBlob.size === 0 || !('share' in navigator)) return;
    setSharingImage(true);
    try {
      const file = new File([posterBlob], posterFileName, { type: 'image/jpeg' });
      await navigator.share({
        title: `${request.state.hostName} · ${imageName}`,
        text: request.state.greeting,
        files: [file]
      });
      toast.success(`${imageName}已交由系统分享`);
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      toast.error('分享未完成，请先保存图片再发送');
    } finally {
      setSharingImage(false);
    }
  };

  const saveCard = async () => {
    if (hasPhotos && !includePhotos) return toast.info('请先确认包含照片');
    setBusy(true);
    try {
      const file = await makeCard(state, lightingIntensity, snowIntensity);
      const a = document.createElement('a');
      a.download = isCoDrawn ? '北境星光-霜窗合画.html' : hasFrost ? '北境星光-霜窗来信.html' : file.name;
      a.href = URL.createObjectURL(file);
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      toast.success(
        hasPhotos
          ? '离线网页已保存（含照片与笔迹，微信发送后请用浏览器打开）'
          : '离线网页已保存（发给微信好友后请用浏览器打开）'
      );
    } catch {
      toast.error('互动网页打包失败，请保存上方的贺卡图或重新打开页面再试');
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = () => {
    if (failed) {
      setRetry(value => value + 1);
      return;
    }
    if (!posterUrl || posterBlob?.size === 0) {
      toast.info('正在生成高清贺卡，请稍候片刻');
      return;
    }
    const a = document.createElement('a');
    a.href = posterUrl;
    a.download = posterFileName;
    a.click();
    toast.success(`${imageName}已保存`);
  };

  const handleExportConfig = () => {
    if (!configConsent) return;
    const content = buildCabinConfigJs(state, lightingIntensity, snowIntensity);
    const blob = new Blob([content], { type: 'application/javascript;charset=utf-8' });
    const configUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = configUrl;
    a.download = 'config.js';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(configUrl), 1500);
    toast.success('已导出完整 config.js（含照片、圣诞帽、礼物、笔迹与密信）');
  };

  const joined = relayMode === 'joined';
  const imageButtonLabel = failed
    ? '重新生成贺卡'
    : !current
      ? (invite ? '生成房产证…' : '生成贺卡中…')
      : invite ? '保存房产证' : isCoDrawn ? '保存合画图' : hasFrost ? '保存霜窗图' : '保存贺卡图';
  const offlineButtonLabel = relayBusy || busy
    ? '正在打包…'
    : invite ? '保存邀请网页' : joined ? '保存合挂网页' : '保存离线网页';
  const linkCopied = canonicalRelay ? relayCopied : copied;
  const linkButtonLabel = linkCopied
    ? '已复制链接'
    : invite ? '复制邀请链接' : joined ? '复制合挂链接' : '复制分享链接';
  const canExportConfig = !canonicalRelay ||
    (relayMode === 'solo' && !relay?.style && !relay?.items.some(item => item.id.startsWith('memory-')));
  const title = invite ? '送你一间圣诞屋' : joined ? '送回我们的圣诞屋' : isCoDrawn ? '带走这份霜窗合画' :
    hasFrost ? '寄出霜窗来信' : '寄一张圣诞贺卡';
  const description = invite ? '发给对方后，TA 可以往树上再挂一份回忆并回传。' :
    joined ? '已封存你们两人的装饰，发回给对方即可收藏。' :
    hasFrost ? '打开链接或离线网页就能重播你的霜窗笔迹。' : '发给朋友点开就能看树、拆礼盒、听圣诞唱片。';
  const qrVisible = Boolean(request.shareUrl) && request.shareUrl.length <= 1800;
  const editor = useRef<HTMLDivElement>(null);

  return (
    <GlassDialog open onOpenChange={open => { if (!open) onClose(); }}>
      <GlassDialogContent className="cabin-modal-surface deed-modal" dim={0.42}>
        <header className="deed-heading">
          <GlassDialogTitle className="font-serif-luxury">{title}</GlassDialogTitle>
          {editable && (
            <button className="deed-edit-link" type="button"
              onClick={() => editor.current?.querySelector<HTMLElement>(invite ? 'input' : 'textarea')?.focus()}>
              {invite ? '落款' : '写寄语'}
            </button>
          )}
          <GlassDialogClose>完成</GlassDialogClose>
        </header>
        <GlassDialogDescription className="sr-only">{description}</GlassDialogDescription>

        <div className="deed-layout luxury-scroll">
          <div className="deed-print">
            {relay?.mode === 'solo' && (
              <div className="deed-switch" role="group" aria-label="分享方式" data-invite={invite}>
                <button type="button" aria-pressed={!invite} disabled={relayBusy} onClick={() => setShareChoice('card')}>
                  单人贺卡
                </button>
                <button type="button" aria-pressed={invite} disabled={relayBusy} onClick={() => setShareChoice('invite')}>
                  邀请一起装饰
                </button>
              </div>
            )}
            <div className="deed-proof" aria-busy={!current && !failed}>
              {preview ? (
                <img
                  data-testid="viral-poster-preview"
                  data-ready={Boolean(current)}
                  src={preview.url}
                  width={preview.width}
                  height={preview.height}
                  alt={invite ? `圣诞房产证，${dedication.from.trim() || '我'}把${request.state.hostName || '北境星光'}赠予${dedication.to.trim() || '亲爱的你'}，${request.state.greeting}` :
                    hasFrost ? '霜窗贺卡预览图' : '圣诞屋专属贺卡'}
                />
              ) : (
                <div className={`deed-pending ${failed ? '' : 'deed-pending-skeleton'}`} role="status">
                  {failed ? <>
                    <span>暂时无法生成图片</span>
                    <button type="button" onClick={() => setRetry(value => value + 1)}>重新生成</button>
                  </> : '正在制作高清纪念卡…'}
                </div>
              )}
            </div>
          </div>

          <div className="deed-editor luxury-scroll" ref={editor}>
            {editable && (
              <fieldset className="deed-fields" disabled={relayBusy || busy}>
                {invite && <>
                  <label>赠予谁
                    <input data-testid="deed-to" autoComplete="off" maxLength={16} value={dedication.to}
                      placeholder="亲爱的你" onChange={event => updateDedication('to', event.target.value)} />
                  </label>
                  <label>谁送的
                    <input data-testid="deed-from" autoComplete="off" maxLength={16} value={dedication.from}
                      placeholder="我" onChange={event => updateDedication('from', event.target.value)} />
                  </label>
                </>}
                <label className="deed-full">圣诞屋名
                  <input aria-label="圣诞屋名（≤16字）" maxLength={16} value={state.hostName}
                    placeholder="北境星光" onChange={event => updateMeta(event.target.value, state.greeting)} />
                </label>
                <label className="deed-full">门口寄语
                  <textarea maxLength={80} rows={2} value={state.greeting}
                    placeholder={invite ? '这间圣诞小屋，往后就归你啦。' : '愿你今夜有灯，有雪，有人等。'}
                    onChange={event => updateMeta(state.hostName, event.target.value)} />
                </label>
              </fieldset>
            )}

            <div className="deed-includes">
              <p className="deed-meta-line">
                {relayPreview ? (
                  <>
                    {relayPreview.giftCount} 份礼物
                    {relayPreview.hasSecretLetter && ' · 1 封密信'}
                    {relayPreview.hasFrost && ' · 霜窗笔迹'}
                  </>
                ) : description}
              </p>
              {canonicalRelay && relayHasMedia && (
                <label>
                  <input type="checkbox" checked={includeMedia} disabled={relayBusy}
                    onChange={event => setIncludeMedia(event.target.checked)} />
                  包含媒体记忆（{relayMediaCount} 个）
                </label>
              )}
              {hasPhotos && !canonicalRelay && (
                <label>
                  <input type="checkbox" checked={includePhotos} disabled={busy}
                    onChange={event => setIncludePhotos(event.target.checked)} />
                  {fragmentsFailed || portable ? '在离线网页中包含照片' : '在链接和离线网页中包含照片'}
                </label>
              )}
              {!invite && (dedication.to || dedication.from) && (
                <div className="deed-signature">
                  <span>离线网页署名：{dedication.from || '我'} 送给 {dedication.to || '你'}</span>
                  {editable && <button type="button" disabled={busy || relayBusy} onClick={() => {
                    const empty = { to: '', from: '' };
                    setDedication(empty);
                    writeDedication(empty);
                  }}>清除署名</button>}
                </div>
              )}
              {music && <p className="deed-notice">含自选音乐《{music}》，将随离线网页一起发送。</p>}
              {longLinkWarning && <p className="deed-notice">链接较长（约 {Math.ceil(url.length / 1000)}K 字符），如聊天软件截断请改发离线网页。</p>}
            </div>

            {canCopyLink ? (
              <>
                <GlassButton
                  data-testid={canonicalRelay ? (relayMode === 'solo' ? 'relay-copy-card-link-btn' : 'relay-copy-share-btn') : 'copy-share-link-btn'}
                  material="tinted"
                  className="deed-primary deed-web"
                  icon={linkCopied ? <Check /> : <Copy />}
                  disabled={relayBusy}
                  onClick={canonicalRelay ? handleRelayCopy : handleCopy}
                >
                  {linkButtonLabel}
                </GlassButton>
                <div className="deed-actions">
                  <GlassButton
                    data-testid="download-frost-card-btn"
                    material="tinted"
                    className="deed-secondary"
                    icon={<Download />}
                    aria-busy={!current && !failed}
                    disabled={!current && !failed}
                    onClick={handleDownload}
                  >
                    {imageButtonLabel}
                  </GlassButton>
                  {import.meta.env.PROD && (
                    <GlassButton
                      data-testid={canonicalRelay ? 'relay-save-offline-btn' : 'save-offline-card-btn'}
                      material="tinted"
                      className="deed-secondary"
                      aria-busy={relayBusy || busy}
                      icon={<FileCode2 />}
                      disabled={relayBusy || busy}
                      onClick={() => canonicalRelay ? handleRelayExport() : saveCard()}
                    >
                      {offlineButtonLabel}
                    </GlassButton>
                  )}
                </div>
              </>
            ) : (
              <>
                {import.meta.env.PROD && (
                  <GlassButton
                    data-testid={canonicalRelay ? 'relay-save-offline-btn' : 'save-offline-card-btn'}
                    material="tinted"
                    className="deed-primary deed-web"
                    aria-busy={relayBusy || busy}
                    icon={<FileCode2 />}
                    disabled={relayBusy || busy}
                    onClick={() => canonicalRelay ? handleRelayExport() : saveCard()}
                  >
                    {offlineButtonLabel}
                  </GlassButton>
                )}
                <div className="deed-actions">
                  <GlassButton
                    data-testid="download-frost-card-btn"
                    material="tinted"
                    className={import.meta.env.PROD ? 'deed-secondary' : 'deed-primary'}
                    icon={<Download />}
                    aria-busy={!current && !failed}
                    disabled={!current && !failed}
                    onClick={handleDownload}
                  >
                    {imageButtonLabel}
                  </GlassButton>
                  {canShareImage && (
                    <GlassButton
                      data-testid="native-share-image-btn"
                      material="tinted"
                      className="deed-secondary"
                      icon={<Share2 />}
                      disabled={sharingImage || !posterBlob}
                      onClick={handleShareImageFile}
                    >
                      {sharingImage ? '正在分享…' : invite ? '分享房产证' : '分享贺卡图'}
                    </GlassButton>
                  )}
                </div>
                {import.meta.env.PROD && (
                  <p className="deed-hint">
                    {canonicalRelay && relayHasMedia && !includeMedia
                      ? '勾选上方「包含媒体记忆」后可打包照片与音视频一起发送。'
                      : '离线网页断网也能打开；微信发给好友后，点右上角用浏览器打开即可互动。'}
                  </p>
                )}
              </>
            )}

            <p className="deed-privacy">
              {qrVisible
                ? '贺卡已附扫码直达二维码 · 内容未加密，请只发给信任的人'
                : '祝福、笔迹与密信未加密，请只发给信任的人'}
            </p>

            <details className="deed-more">
              <summary>更多导出与署名</summary>
              <div className="deed-more-grid">
                {canCopyLink && 'share' in navigator && (
                  <button type="button" data-testid="relay-system-share-btn" disabled={relayBusy}
                    onClick={canonicalRelay ? handleRelaySystemShare : handleShareLink}>
                    <Share2 />系统分享链接
                  </button>
                )}
                {canCopyLink && canShareImage && (
                  <button type="button" data-testid="native-share-image-btn" disabled={sharingImage || !posterBlob}
                    onClick={handleShareImageFile}>
                    <Share2 />{sharingImage ? '正在分享…' : '分享贺卡图'}
                  </button>
                )}
                {canonicalRelay && import.meta.env.PROD && 'share' in navigator && 'canShare' in navigator && (
                  <button type="button" disabled={relayBusy} onClick={() => handleRelayExport(false, true)}>
                    <FileCode2 />{readyFile ? '分享网页文件' : '系统分享网页'}
                  </button>
                )}
                {!canonicalRelay && localOnly && !portable && (
                  <button type="button" data-testid="copy-local-link-btn" disabled={!url} onClick={handleCopy}>
                    {copied ? <Check /> : <Copy />}{copied ? '已复制本机地址' : '复制本机预览'}
                  </button>
                )}
                {snapshotDataUrl && !hasFrost && (
                  <a href={snapshotDataUrl} download="北境星光-壁纸.jpg">
                    <Download />保存原图壁纸
                  </a>
                )}
                {snapshotDataUrl && !hasFrost && snowFormat() && (
                  <button type="button" onClick={recordSnow}>
                    {recording ? '取消录制' : '6 秒落雪视频'}
                  </button>
                )}
                {import.meta.env.PROD && canonicalRelay && relay?.mode === 'solo' && (
                  <button type="button" disabled={relayBusy} onClick={() => handleRelayExport(true)}>
                    保存同款模板
                  </button>
                )}
              </div>

              {canExportConfig && (
                <details className="deed-subdetails">
                  <summary>导出 config.js（自部署用）</summary>
                  <label>
                    <input type="checkbox" checked={configConsent} onChange={event => setConfigConsent(event.target.checked)} />
                    确认导出完整配置（含照片、礼物与密信）
                  </label>
                  <button type="button" disabled={!configConsent} onClick={handleExportConfig}>
                    <FileCode2 />下载 config.js
                  </button>
                </details>
              )}
              <details className="deed-subdetails">
                <summary>窗景与音乐来源</summary>
                <p><a className="underline" href="https://commons.wikimedia.org/wiki/File:Aurora_Borealis_Troms%C3%B8_Norway.jpg" target="_blank" rel="noreferrer">挪威极光 · Andi Gentsch</a> · <a href="https://creativecommons.org/licenses/by-sa/2.0/" target="_blank" rel="noreferrer">CC BY-SA 2.0</a></p>
                <p><a className="underline" href="https://commons.wikimedia.org/wiki/File:New_York_City_Skyline_at_night.jpg" target="_blank" rel="noreferrer">纽约夜景 · Jerry Steinfield</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a></p>
                <p><a className="underline" href="https://commons.wikimedia.org/wiki/File:Snowy_Trees_(15520072273).jpg" target="_blank" rel="noreferrer">芬兰雪松 · Timo Newton-Syms</a> · <a href="https://creativecommons.org/licenses/by-sa/2.0/" target="_blank" rel="noreferrer">CC BY-SA 2.0</a></p>
                <p>原片来自 Wikimedia Commons，已转为 WebP。芬兰照片等比缩至 4096 像素宽。显示时调整取景和光色，照片沿用各自许可。</p>
                <p className="mt-3">圣诞音乐 · 公有领域录音</p>
                {carols.map(song => <p key={song.file}><a className="underline" href={song.source} target="_blank" rel="noreferrer">{song.title} · {song.artist}</a></p>)}
                <p><a className="underline" href="https://kenney.nl/assets/interface-sounds" target="_blank" rel="noreferrer">玻璃轻碰 · Kenney Interface Sounds</a> · CC0</p>
              </details>
            </details>
          </div>
        </div>
      </GlassDialogContent>
    </GlassDialog>
  );
}
