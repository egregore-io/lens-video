import { useSyncExternalStore } from "react";
import { RotateCcw } from "lucide-react";
import {
  useWholeScreenActive,
  type ExtensionHeaderControlsProps,
  type SurfaceHeaderDescriptor,
  type SurfaceHeaderFactory,
} from "@lens/plugin";

export type VideoBarState = {
  filmName: string;
  hasFilm: boolean;
  canUndo: boolean;
  undoLabel: string;
  exportOpen: boolean;
  onUndo: () => void;
  onToggleExport: () => void;
};

type Entry = {
  state: VideoBarState;
  descriptor: SurfaceHeaderDescriptor;
};

const EMPTY_DESCRIPTOR: SurfaceHeaderDescriptor = Object.freeze({ title: "Video" });
const entries = new Map<string, Entry>();
const listeners = new Set<() => void>();

function notify() {
  for (const fn of listeners) fn();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function publishVideoBarState(scopeKey: string, state: VideoBarState) {
  const title = state.hasFilm && state.filmName.trim() ? state.filmName.trim() : "Video";
  const prev = entries.get(scopeKey);
  const descriptor: SurfaceHeaderDescriptor =
    prev?.descriptor.title === title ? prev.descriptor : Object.freeze({ title });
  entries.set(scopeKey, { state, descriptor });
  notify();
}

export function clearVideoBarState(scopeKey: string) {
  if (entries.delete(scopeKey)) notify();
}

function resolveScopeKey(params?: Readonly<Record<string, unknown>>): string {
  const fromParam = typeof params?.projectId === "string" ? params.projectId : "";
  if (fromParam && entries.has(fromParam)) return fromParam;
  if (entries.has("")) return "";
  const first = entries.keys().next();
  return first.done ? fromParam : first.value;
}

export function createVideoHeaderFactory(): SurfaceHeaderFactory {
  return (instance) => ({
    getSnapshot() {
      const key = resolveScopeKey(instance.params);
      return entries.get(key)?.descriptor ?? EMPTY_DESCRIPTOR;
    },
    subscribe,
  });
}

export function VideoBarTools({ pane }: ExtensionHeaderControlsProps) {
  const wholeScreen = useWholeScreenActive();
  const state = useSyncExternalStore(
    subscribe,
    () => {
      const key = resolveScopeKey(pane?.params);
      return entries.get(key)?.state ?? null;
    },
    () => null,
  );

  if (!wholeScreen || !state?.hasFilm) return null;

  return (
    <span className="lv-ws-bar-tools">
      <button
        type="button"
        className="lv-tool"
        aria-label={state.undoLabel}
        title={state.undoLabel}
        disabled={!state.canUndo}
        onClick={state.onUndo}
      >
        <RotateCcw size={15} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="lv-key lv-key-main"
        data-act="export"
        aria-expanded={state.exportOpen}
        onClick={state.onToggleExport}
      >
        Export
      </button>
    </span>
  );
}
