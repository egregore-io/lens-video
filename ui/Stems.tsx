import { useEffect, useState } from "react";
import { FPS } from "./cut";
import { useMedia } from "./media";
import { soundClipEnvelope, type SoundClip, type SoundLayerMedia, type TimelineLayer } from "./layers";
import type { VideoStorage } from "./storage";

export const tracks = ["Voice", "Music", "Effects"] as const;
export type Track = (typeof tracks)[number];
export type Stems = Partial<Record<Track, { name: string; id: string; muted: boolean; level: number }>>;

export type AudioLayerEntry = {
  id: string;
  name: string;
  mediaId?: string;
  mediaName?: string;
  muted: boolean;
  level: number;
  legacyTrack?: Track;
};

export function soundEntriesFrom(
  stems?: Stems,
  soundLayers?: readonly TimelineLayer[],
): AudioLayerEntry[] {
  if (soundLayers && soundLayers.length > 0) {
    return soundLayers.map((layer) => ({
      id: layer.id,
      name: layer.name,
      mediaId: layer.media?.id,
      mediaName: layer.media?.name,
      muted: Boolean(layer.muted),
      level: layer.level ?? 100,
      legacyTrack: layer.legacyTrack,
    }));
  }
  return tracks.map((track) => {
    const lane = stems?.[track];
    return {
      id: track,
      name: track,
      mediaId: lane?.id,
      mediaName: lane?.name,
      muted: Boolean(lane?.muted),
      level: lane?.level ?? 100,
      legacyTrack: track,
    };
  });
}

function SoundLayerRow({
  entry,
  store,
  onMedia,
  onLevel,
  onToggleMute,
}: {
  entry: AudioLayerEntry;
  store?: VideoStorage;
  onMedia: (media: SoundLayerMedia | undefined) => void;
  onLevel: (level: number) => void;
  onToggleMute: () => void;
}) {
  const source = useMedia(store, entry.mediaId);
  const [status, set] = useState("");
  const placeholder =
    entry.legacyTrack === "Voice"
      ? "Narration"
      : entry.legacyTrack === "Music"
        ? "Music"
        : entry.legacyTrack === "Effects"
          ? "Impact"
          : entry.name;

  return (
    <div className="lv-stem">
      <label>
        ∿　{entry.mediaName ?? `${placeholder} · Import`}
        <input
          type="file"
          aria-label={`Import ${entry.name}`}
          disabled={!store || status === "Loading…"}
          accept="audio/wav,audio/mpeg,audio/ogg,audio/webm,audio/mp4,audio/x-wav"
          onChange={async (e) => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = "";
            if (!file || !store) return;
            set("Loading…");
            try {
              if (file.size > 32 * 1024 * 1024 || !file.type.startsWith("audio/")) throw Error();
              const data = await new OfflineAudioContext(1, 1, 24000).decodeAudioData(await file.arrayBuffer());
              if (!data.duration || data.duration > 1800) throw Error();
              const id = await store.putMedia(file);
              onMedia({ name: file.name.slice(0, 120), id });
              set("");
            } catch {
              set("Choose decodable audio up to 32 MiB and 30 minutes.");
            }
          }}
        />
      </label>
      {(status || source?.error) && <small role="status">{status || source?.error}</small>}
      {entry.mediaId && (
        <>
          {source?.url && <audio aria-label={`Audition ${entry.name}`} controls src={source.url} />}
          <div className="lv-actions">
            <input
              type="range"
              min={0}
              max={100}
              aria-label={`${entry.name} level`}
              value={entry.level}
              onChange={(e) => onLevel(Number(e.target.value))}
            />
            <button type="button" aria-pressed={entry.muted} onClick={onToggleMute}>
              {entry.muted ? "Unmute" : "Mute"} {entry.name}
            </button>
            <button type="button" aria-label={`Remove ${entry.name}`} onClick={() => onMedia(undefined)}>
              ×
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export function AudioBin({
  store,
  stems = {},
  change,
  soundLayers,
  onSetLayerMedia,
  onSetLayerLevel,
  onToggleLayerMute,
}: {
  store?: VideoStorage;
  stems?: Stems;
  change: (s: Stems) => void;
  soundLayers?: readonly TimelineLayer[];
  onSetLayerMedia?: (layerId: string, media: SoundLayerMedia | undefined) => void;
  onSetLayerLevel?: (layerId: string, level: number) => void;
  onToggleLayerMute?: (layerId: string) => void;
}) {
  if (soundLayers && soundLayers.length > 0 && onSetLayerMedia && onSetLayerLevel && onToggleLayerMute) {
    const entries = soundEntriesFrom(stems, soundLayers);
    return (
      <>
        {entries.map((entry) => (
          <SoundLayerRow
            key={entry.id}
            entry={entry}
            store={store}
            onMedia={(media) => onSetLayerMedia(entry.id, media)}
            onLevel={(level) => onSetLayerLevel(entry.id, level)}
            onToggleMute={() => onToggleLayerMute(entry.id)}
          />
        ))}
      </>
    );
  }
  return (
    <>
      {tracks.map((track) => {
        const lane = stems[track];
        return (
          <SoundLayerRow
            key={track}
            entry={{
              id: track,
              name: track,
              mediaId: lane?.id,
              mediaName: lane?.name,
              muted: Boolean(lane?.muted),
              level: lane?.level ?? 100,
              legacyTrack: track,
            }}
            store={store}
            onMedia={(media) =>
              change({
                ...stems,
                [track]: media ? { name: media.name, id: media.id, muted: false, level: 100 } : undefined,
              })
            }
            onLevel={(level) => {
              if (!lane) return;
              change({ ...stems, [track]: { ...lane, level } });
            }}
            onToggleMute={() => {
              if (!lane) return;
              change({ ...stems, [track]: { ...lane, muted: !lane.muted } });
            }}
          />
        );
      })}
    </>
  );
}

export type Buffers = Record<string, AudioBuffer>;

export function useStemBuffers(
  store?: VideoStorage,
  stems?: Stems,
  soundLayers?: readonly TimelineLayer[],
  soundClips?: readonly SoundClip[],
) {
  const [data, set] = useState<{ buffers: Buffers; error?: string }>({ buffers: {} });
  const entries = soundEntriesFrom(stems, soundLayers);
  const clipSig = (soundClips ?? []).map((c) => c.mediaId).filter(Boolean).sort().join(",");
  const sig = `${entries.map((e) => `${e.id}:${e.mediaId ?? ""}`).join("|")}#${clipSig}`;

  useEffect(() => {
    const ctl = new AbortController();
    set({ buffers: {} });
    const hasAny = entries.some((e) => Boolean(e.mediaId)) || (soundClips ?? []).some((c) => Boolean(c.mediaId));
    if (store && hasAny) {
      void loadAudioLayerBuffers(store, entries, ctl.signal, soundClips)
        .then((buffers) => {
          if (!ctl.signal.aborted) set({ buffers });
        })
        .catch(() => {
          if (!ctl.signal.aborted) set({ buffers: {}, error: "Audio lane unavailable" });
        });
    }
    return () => ctl.abort();
  }, [store, sig]);
  return data;
}

export async function loadAudioLayerBuffers(
  store: VideoStorage,
  entries: readonly AudioLayerEntry[],
  signal: AbortSignal,
  soundClips?: readonly SoundClip[],
): Promise<Buffers> {
  const buffers: Buffers = {};
  const byMediaId = new Map<string, AudioBuffer>();
  const decodeMedia = async (mediaId: string): Promise<AudioBuffer> => {
    let decoded = byMediaId.get(mediaId);
    if (!decoded) {
      const blob = await store.getMedia(mediaId, signal);
      decoded = await new OfflineAudioContext(2, 1, 44100).decodeAudioData(await blob.arrayBuffer());
      signal.throwIfAborted();
      byMediaId.set(mediaId, decoded);
    }
    buffers[mediaId] = decoded;
    return decoded;
  };
  for (const entry of entries) {
    if (!entry.mediaId) continue;
    const decoded = await decodeMedia(entry.mediaId);
    buffers[entry.id] = decoded;
    if (entry.legacyTrack) buffers[entry.legacyTrack] = decoded;
  }
  for (const clip of soundClips ?? []) {
    if (!clip.mediaId) continue;
    await decodeMedia(clip.mediaId);
  }
  return buffers;
}

export async function loadStems(
  store: VideoStorage,
  stems: Stems | undefined,
  signal: AbortSignal,
): Promise<Buffers> {
  return loadAudioLayerBuffers(store, soundEntriesFrom(stems), signal);
}

export function stemMixer(context: AudioContext, out: AudioNode) {
  const active = new Map<
    string,
    { node: AudioBufferSourceNode; gain: GainNode; offset: number; when: number; clipId?: string }
  >();
  function stop(key: string) {
    const item = active.get(key);
    if (item) {
      item.node.stop();
      item.node.disconnect();
      item.gain.disconnect();
      active.delete(key);
    }
  }
  return {
    pause: () => {
      for (const key of [...active.keys()]) stop(key);
    },
    tick(
      stems: Stems | undefined,
      buffers: Buffers,
      at: number,
      speed: number,
      mix: { track: string; gain: number; duck: boolean; reduceNoise: boolean },
      soundLayers?: readonly TimelineLayer[],
      soundClips?: readonly SoundClip[],
      timelineAt?: number,
    ) {
      const entries = soundEntriesFrom(stems, soundLayers);
      const entryIds = new Set(entries.map((e) => e.id));
      for (const key of [...active.keys()]) {
        if (!entryIds.has(key)) stop(key);
      }
      const clipsByLayer = new Map<string, SoundClip[]>();
      for (const clip of soundClips ?? []) {
        const list = clipsByLayer.get(clip.layerId) ?? [];
        list.push(clip);
        clipsByLayer.set(clip.layerId, list);
      }
      const tlSec = timelineAt ?? at;

      const voiceEntry = entries.find((e) => e.legacyTrack === "Voice" || e.name.toLowerCase() === "voice");
      let duck = false;
      if (mix.duck && voiceEntry && !voiceEntry.muted && voiceEntry.level > 0) {
        const voiceClips = clipsByLayer.get(voiceEntry.id);
        if (voiceClips && voiceClips.length > 0) {
          const activeVoice = voiceClips.find((c) => tlSec >= c.start / FPS && tlSec < c.end / FPS);
          const vBuf = activeVoice ? buffers[activeVoice.mediaId] : undefined;
          if (activeVoice && vBuf) {
            const vOffset = activeVoice.sourceStart / FPS + (tlSec - activeVoice.start / FPS);
            const data = vBuf.getChannelData(0);
            const idx = Math.floor(vOffset * vBuf.sampleRate);
            const env = soundClipEnvelope(activeVoice, tlSec);
            if (idx >= 0 && idx < data.length && env > 0.05) {
              duck = data.subarray(idx, idx + 1024).some((x) => Math.abs(x * env) > 0.035);
            }
          }
        } else {
          const voiceBuf = buffers[voiceEntry.id] ?? buffers.Voice;
          if (voiceBuf) {
            const data = voiceBuf.getChannelData(0);
            const i = Math.floor(at * voiceBuf.sampleRate);
            duck = data.subarray(i, i + 1024).some((x) => Math.abs(x) > 0.035);
          }
        }
      }

      for (const entry of entries) {
        if (entry.muted || entry.level <= 0) {
          stop(entry.id);
          continue;
        }
        const layerClips = clipsByLayer.get(entry.id);
        let buf: AudioBuffer | undefined;
        let offset = at;
        let clipGain = 1;
        let clipId: string | undefined;

        if (layerClips && layerClips.length > 0) {
          const activeClip = layerClips.find((c) => tlSec >= c.start / FPS && tlSec < c.end / FPS);
          if (!activeClip) {
            stop(entry.id);
            continue;
          }
          buf = buffers[activeClip.mediaId];
          offset = activeClip.sourceStart / FPS + (tlSec - activeClip.start / FPS);
          const env = soundClipEnvelope(activeClip, tlSec);
          clipGain = ((activeClip.volume ?? 100) / 100) * env;
          clipId = activeClip.id;
          if (!buf || offset < 0 || offset >= buf.duration) {
            stop(entry.id);
            continue;
          }
        } else {
          buf = buffers[entry.id];
          if (!buf || !entry.mediaId || at >= buf.duration) {
            stop(entry.id);
            continue;
          }
        }

        let item = active.get(entry.id);
        if (
          !item ||
          item.clipId !== clipId ||
          item.node.buffer !== buf ||
          speed !== item.node.playbackRate.value ||
          Math.abs(item.offset + (context.currentTime - item.when) * speed - offset) > 0.12
        ) {
          stop(entry.id);
          const node = context.createBufferSource();
          const gain = context.createGain();
          node.buffer = buf;
          node.playbackRate.value = speed;
          node.connect(gain).connect(out);
          node.start(0, offset);
          item = { node, gain, offset, when: context.currentTime, clipId };
          active.set(entry.id, item);
        }
        const matchesTrack =
          mix.track === "Mix" || mix.track === entry.id || mix.track === entry.name || mix.track === entry.legacyTrack;
        const level = (entry.level / 100) * clipGain * (matchesTrack ? mix.gain : 1);
        const isMusic = entry.legacyTrack === "Music" || entry.name.toLowerCase() === "music";
        item.gain.gain.setTargetAtTime(level * (duck && isMusic ? 0.25 : 1), context.currentTime, 0.01);
      }
    },
  };
}
