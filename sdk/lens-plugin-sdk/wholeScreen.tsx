import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentType,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

export const MAX_WHOLE_SCREEN_LEFT_TABS = 4;
export const MAX_WHOLE_SCREEN_RIGHT_TABS = 4;

export interface WholeScreenLeftTabSpec {
  id: string;
  label: string;
  Icon?: ComponentType<{ className?: string }>;
  order?: number;
}

export interface WholeScreenRightTabSpec {
  id: string;
  label: string;
  badge?: number;
  defaultOpen?: boolean;
  order?: number;
}

export interface WholeScreenRightState {
  open: boolean;
  activeTabId: string | null;
  dockedChat?: unknown;
}

export interface WholeScreenOwnerValue {
  surfaceId: string;
  ownsLeftRail: boolean;
  ownsRightDrawer: boolean;
  wholeScreen: boolean;
}

export interface WholeScreenSlotsStore {
  subscribe(listener: () => void): () => void;
  attachLeftTab(owner: string, spec: WholeScreenLeftTabSpec): () => void;
  attachRightTab(owner: string, spec: WholeScreenRightTabSpec): () => void;
  leftTarget(owner: string, tabId: string): HTMLElement | undefined;
  rightTarget(owner: string, tabId: string): HTMLElement | undefined;
  readLeftTabs(owner: string | null): readonly WholeScreenLeftTabSpec[];
  readRightTabs(owner: string | null): readonly WholeScreenRightTabSpec[];
  readRightState(owner: string | null): WholeScreenRightState;
  toggleRightDrawer(owner: string): void;
  openRightTab(owner: string, tabId: string): void;
  closeRightDrawer(owner: string): void;
}

const DEFAULT_RIGHT_STATE: WholeScreenRightState = Object.freeze({
  open: false,
  activeTabId: null,
});

const EMPTY_LEFT_TABS: readonly WholeScreenLeftTabSpec[] = Object.freeze([]);
const EMPTY_RIGHT_TABS: readonly WholeScreenRightTabSpec[] = Object.freeze([]);
const noop = () => () => {};

export const WholeScreenOwnerContext = createContext<WholeScreenOwnerValue | null>(null);
export const WholeScreenSlotsContext = createContext<WholeScreenSlotsStore | null>(null);

export function canTakeWholeScreen(surface: { wholeScreen?: { eligible?: boolean } } | null | undefined): boolean {
  return Boolean(surface?.wholeScreen?.eligible);
}

export function useWholeScreenActive(): boolean {
  return Boolean(useContext(WholeScreenOwnerContext)?.wholeScreen);
}

export function useWholeScreenLeftHosted(tabId?: string): boolean {
  const owner = useContext(WholeScreenOwnerContext);
  const store = useContext(WholeScreenSlotsContext);
  const activeOwner = owner?.ownsLeftRail ? owner.surfaceId : null;
  return useSyncExternalStore(
    store?.subscribe ?? noop,
    () => {
      if (!store || !activeOwner) return false;
      if (tabId) return Boolean(store.leftTarget(activeOwner, tabId));
      return store.readLeftTabs(activeOwner).length > 0;
    },
    () => false,
  );
}

export function useWholeScreenRightHosted(tabId?: string): boolean {
  const owner = useContext(WholeScreenOwnerContext);
  const store = useContext(WholeScreenSlotsContext);
  const activeOwner = owner?.ownsRightDrawer ? owner.surfaceId : null;
  return useSyncExternalStore(
    store?.subscribe ?? noop,
    () => {
      if (!store || !activeOwner) return false;
      if (tabId) return Boolean(store.rightTarget(activeOwner, tabId));
      return store.readRightTabs(activeOwner).length > 0;
    },
    () => false,
  );
}

export function useWholeScreenRightControls() {
  const owner = useContext(WholeScreenOwnerContext);
  const store = useContext(WholeScreenSlotsContext);
  const surfaceId = owner?.ownsRightDrawer ? owner.surfaceId : null;
  const state = useSyncExternalStore(
    store?.subscribe ?? noop,
    () => (store && surfaceId ? store.readRightState(surfaceId) : DEFAULT_RIGHT_STATE),
    () => DEFAULT_RIGHT_STATE,
  );
  const tabs = useSyncExternalStore(
    store?.subscribe ?? noop,
    () => (store && surfaceId ? store.readRightTabs(surfaceId) : EMPTY_RIGHT_TABS),
    () => EMPTY_RIGHT_TABS,
  );

  const toggle = useCallback(() => {
    if (store && surfaceId) store.toggleRightDrawer(surfaceId);
  }, [store, surfaceId]);

  const openTab = useCallback(
    (tabId: string) => {
      if (store && surfaceId) store.openRightTab(surfaceId, tabId);
    },
    [store, surfaceId],
  );

  const close = useCallback(() => {
    if (store && surfaceId) store.closeRightDrawer(surfaceId);
  }, [store, surfaceId]);

  return useMemo(
    () => ({
      available: Boolean(store && surfaceId && (tabs.length > 0 || state.dockedChat)),
      open: state.open,
      activeTabId: state.activeTabId,
      toggle,
      openTab,
      close,
    }),
    [store, surfaceId, tabs.length, state.dockedChat, state.open, state.activeTabId, toggle, openTab, close],
  );
}

export function WholeScreenLeftTab({
  id,
  label,
  Icon,
  order,
  children,
}: WholeScreenLeftTabSpec & { children: ReactNode }) {
  const owner = useContext(WholeScreenOwnerContext);
  const store = useContext(WholeScreenSlotsContext);
  const activeOwner = owner?.ownsLeftRail ? owner.surfaceId : null;
  const target = useSyncExternalStore(
    store?.subscribe ?? noop,
    () => (store && activeOwner ? store.leftTarget(activeOwner, id) : undefined),
    () => undefined,
  );

  useLayoutEffect(() => {
    if (!store || !activeOwner) return undefined;
    return store.attachLeftTab(activeOwner, { id, label, Icon, order });
  }, [store, activeOwner, id, label, Icon, order]);

  return target ? createPortal(children, target) : null;
}

export function WholeScreenRightTab({
  id,
  label,
  badge,
  defaultOpen,
  order,
  children,
}: WholeScreenRightTabSpec & { children: ReactNode }) {
  const owner = useContext(WholeScreenOwnerContext);
  const store = useContext(WholeScreenSlotsContext);
  const activeOwner = owner?.ownsRightDrawer ? owner.surfaceId : null;
  const target = useSyncExternalStore(
    store?.subscribe ?? noop,
    () => (store && activeOwner ? store.rightTarget(activeOwner, id) : undefined),
    () => undefined,
  );

  useLayoutEffect(() => {
    if (!store || !activeOwner) return undefined;
    return store.attachRightTab(activeOwner, { id, label, badge, defaultOpen, order });
  }, [store, activeOwner, id, label, badge, defaultOpen, order]);

  return target ? createPortal(children, target) : null;
}

/** Minimal standalone test host simulating Lens whole-screen left/right rail portals. */
export function createWholeScreenTestStore(): WholeScreenSlotsStore & {
  mountLeftTarget(owner: string, tabId: string, node: HTMLElement | null): () => void;
  mountRightTarget(owner: string, tabId: string, node: HTMLElement | null): () => void;
  setActiveLeftTab(tabId: string): void;
  activeLeftTab(): string | null;
} {
  const listeners = new Set<() => void>();
  const leftSpecs = new Map<string, Map<string, WholeScreenLeftTabSpec>>();
  const rightSpecs = new Map<string, Map<string, WholeScreenRightTabSpec>>();
  const leftNodes = new Map<string, Map<string, HTMLElement>>();
  const rightNodes = new Map<string, Map<string, HTMLElement>>();
  const rightState = new Map<string, WholeScreenRightState>();
  const cachedLeft = new Map<string, readonly WholeScreenLeftTabSpec[]>();
  const cachedRight = new Map<string, readonly WholeScreenRightTabSpec[]>();
  let activeLeft: string | null = null;

  const notify = () => {
    cachedLeft.clear();
    cachedRight.clear();
    for (const fn of listeners) fn();
  };

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    attachLeftTab(owner, spec) {
      const m = leftSpecs.get(owner) ?? new Map();
      m.set(spec.id, spec);
      leftSpecs.set(owner, m);
      if (!activeLeft) activeLeft = spec.id;
      notify();
      return () => {
        m.delete(spec.id);
        notify();
      };
    },
    attachRightTab(owner, spec) {
      const m = rightSpecs.get(owner) ?? new Map();
      m.set(spec.id, spec);
      rightSpecs.set(owner, m);
      const cur = rightState.get(owner) ?? DEFAULT_RIGHT_STATE;
      if (spec.defaultOpen && !cur.activeTabId) {
        rightState.set(owner, { open: true, activeTabId: spec.id });
      }
      notify();
      return () => {
        m.delete(spec.id);
        notify();
      };
    },
    mountLeftTarget(owner, tabId, node) {
      const m = leftNodes.get(owner) ?? new Map();
      const prev = m.get(tabId);
      if (node) {
        if (prev === node) return () => {};
        m.set(tabId, node);
      } else {
        if (prev === undefined) return () => {};
        m.delete(tabId);
      }
      leftNodes.set(owner, m);
      notify();
      return () => {
        if (m.get(tabId) === node) {
          m.delete(tabId);
          notify();
        }
      };
    },
    mountRightTarget(owner, tabId, node) {
      const m = rightNodes.get(owner) ?? new Map();
      const prev = m.get(tabId);
      if (node) {
        if (prev === node) return () => {};
        m.set(tabId, node);
      } else {
        if (prev === undefined) return () => {};
        m.delete(tabId);
      }
      rightNodes.set(owner, m);
      notify();
      return () => {
        if (m.get(tabId) === node) {
          m.delete(tabId);
          notify();
        }
      };
    },
    leftTarget(owner, tabId) {
      return leftNodes.get(owner)?.get(tabId);
    },
    rightTarget(owner, tabId) {
      return rightNodes.get(owner)?.get(tabId);
    },
    readLeftTabs(owner) {
      if (!owner) return EMPTY_LEFT_TABS;
      let list = cachedLeft.get(owner);
      if (!list) {
        list = [...(leftSpecs.get(owner)?.values() ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
        cachedLeft.set(owner, list);
      }
      return list;
    },
    readRightTabs(owner) {
      if (!owner) return EMPTY_RIGHT_TABS;
      let list = cachedRight.get(owner);
      if (!list) {
        list = [...(rightSpecs.get(owner)?.values() ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
        cachedRight.set(owner, list);
      }
      return list;
    },
    readRightState(owner) {
      return (owner ? rightState.get(owner) : undefined) ?? DEFAULT_RIGHT_STATE;
    },
    toggleRightDrawer(owner) {
      const cur = rightState.get(owner) ?? DEFAULT_RIGHT_STATE;
      const firstId = [...(rightSpecs.get(owner)?.keys() ?? [])][0] ?? null;
      rightState.set(owner, { open: !cur.open, activeTabId: cur.activeTabId ?? firstId });
      notify();
    },
    openRightTab(owner, tabId) {
      rightState.set(owner, { open: true, activeTabId: tabId });
      notify();
    },
    closeRightDrawer(owner) {
      const cur = rightState.get(owner) ?? DEFAULT_RIGHT_STATE;
      rightState.set(owner, { ...cur, open: false });
      notify();
    },
    setActiveLeftTab(tabId) {
      activeLeft = tabId;
      notify();
    },
    activeLeftTab() {
      return activeLeft;
    },
  };
}

function TestSlotTarget({
  store,
  surfaceId,
  hidden,
  dataAttr,
  tabId,
}: {
  store: ReturnType<typeof createWholeScreenTestStore>;
  surfaceId: string;
  hidden?: boolean;
  dataAttr: "left" | "right";
  tabId: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    return dataAttr === "left"
      ? store.mountLeftTarget(surfaceId, tabId, node)
      : store.mountRightTarget(surfaceId, tabId, node);
  }, [store, surfaceId, tabId, dataAttr]);
  return (
    <div
      ref={ref}
      hidden={hidden || undefined}
      {...(dataAttr === "left"
        ? { "data-whole-screen-left-tab": tabId }
        : { "data-whole-screen-right-tab": tabId })}
    />
  );
}

export function WholeScreenTestHost({
  active,
  surfaceId = "video-pane-1",
  children,
}: {
  active: boolean;
  surfaceId?: string;
  children: ReactNode;
}) {
  const [store] = useState(() => createWholeScreenTestStore());
  const leftTabs = useSyncExternalStore(
    store.subscribe,
    () => store.readLeftTabs(active ? surfaceId : null),
    () => EMPTY_LEFT_TABS,
  );
  const rightTabs = useSyncExternalStore(
    store.subscribe,
    () => store.readRightTabs(active ? surfaceId : null),
    () => EMPTY_RIGHT_TABS,
  );
  const rightState = useSyncExternalStore(
    store.subscribe,
    () => store.readRightState(active ? surfaceId : null),
    () => DEFAULT_RIGHT_STATE,
  );
  const activeLeftId = store.activeLeftTab() ?? leftTabs[0]?.id ?? null;

  const owner = useMemo<WholeScreenOwnerValue | null>(
    () =>
      active
        ? { surfaceId, ownsLeftRail: true, ownsRightDrawer: true, wholeScreen: true }
        : null,
    [active, surfaceId],
  );

  return (
    <WholeScreenSlotsContext.Provider value={store}>
      <WholeScreenOwnerContext.Provider value={owner}>
        <div className="lv-ws-test-host" data-ws-host={active ? "1" : "0"}>
          {active && (
            <aside aria-label="Lens left rail" data-lens-left-rail="true">
              <div role="tablist" aria-label="Lens left rail tabs">
                {leftTabs.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={activeLeftId === t.id}
                    onClick={() => store.setActiveLeftTab(t.id)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              {leftTabs.map((t) => (
                <TestSlotTarget
                  key={t.id}
                  store={store}
                  surfaceId={surfaceId}
                  tabId={t.id}
                  dataAttr="left"
                  hidden={activeLeftId !== t.id}
                />
              ))}
            </aside>
          )}

          <main>{children}</main>

          {active && (
            <aside aria-label="Lens right side" data-lens-right-side="true" data-open={rightState.open ? "1" : "0"}>
              <div role="tablist" aria-label="Lens right side tabs">
                {rightTabs.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={rightState.open && rightState.activeTabId === t.id}
                    onClick={() => store.openRightTab(surfaceId, t.id)}
                  >
                    {t.label}
                    {t.badge ? ` ${t.badge}` : ""}
                  </button>
                ))}
              </div>
              {rightTabs.map((t) => (
                <TestSlotTarget
                  key={t.id}
                  store={store}
                  surfaceId={surfaceId}
                  tabId={t.id}
                  dataAttr="right"
                  hidden={!rightState.open || rightState.activeTabId !== t.id}
                />
              ))}
            </aside>
          )}
        </div>
      </WholeScreenOwnerContext.Provider>
    </WholeScreenSlotsContext.Provider>
  );
}
