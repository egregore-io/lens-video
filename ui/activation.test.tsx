// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  createTestPluginContext,
  SettingsLookContext,
  validateRawPluginManifest,
} from "@lens/plugin";
import { WholeScreenTestHost } from "../sdk/lens-plugin-sdk/wholeScreen";
import rawManifest from "../lens-plugin.json";
import plugin from "./index";
import { VideoEditor } from "./VideoEditor";
import { sampleProject } from "./Project";
import { createWorkspace } from "./useEditorWorkspace";
import { createVideoHeaderFactory, VideoBarTools } from "./videoHeaderBridge";

afterEach(cleanup);

describe("lens.video standalone activation", () => {
  it("validates lens-plugin.json with wholeScreen tabs and binds both declared surfaces through @lens/plugin", () => {
    const result = validateRawPluginManifest("lens.video", rawManifest);
    expect(result.error).toBeNull();
    expect(result.manifest).toBeTruthy();
    if (!result.manifest) return;

    const videoSurface = result.manifest.contributes?.surfaces?.find((s) => s.id === "video");
    expect(videoSurface?.wholeScreen?.eligible).toBe(true);
    expect(videoSurface?.wholeScreen?.leftTabs?.map((t) => t.id)).toEqual([
      "clips",
      "sound",
      "refs",
      "plan",
    ]);
    expect(videoSurface?.wholeScreen?.rightTabs?.map((t) => t.id)).toEqual([
      "changes",
      "look",
      "text",
      "mix",
    ]);

    const host = createTestPluginContext({
      manifest: result.manifest,
      initialStorage: { loop: true, speechModel: "openai/whisper-base" },
      backendInvoke: async <T,>(verb: string): Promise<T> => {
        if (verb === "library_load") return { revision: 0, state: null } as T;
        if (verb === "speech_models") {
          return {
            default: "openai/whisper-base",
            models: [{ id: "openai/whisper-base", label: "Whisper Base", cached: true }],
          } as T;
        }
        return {} as T;
      },
    });

    plugin.activate(host.ctx);
    expect(host.surfaces.has("video")).toBe(true);
    expect(host.surfaces.has("video-settings")).toBe(true);

    const SettingsSurface = host.surfaces.get("video-settings")!.render;
    render(
      <SettingsLookContext.Provider value={{ rows: {} }}>
        <SettingsSurface active params={{}} updateParams={() => {}} />
      </SettingsLookContext.Provider>,
    );
    expect(screen.getByText("Repeat the part you select")).toBeTruthy();
    expect(screen.getByText("Captions are made with")).toBeTruthy();
  });

  it("hosts all four left and four right tabs in Lens rails in whole-screen mode and preserves state on return", () => {
    const fixture = [createWorkspace(sampleProject(), true)];
    const headerHandle = createVideoHeaderFactory()({
      surfaceInstanceId: "video-pane-1",
      params: { projectId: "proj-1" },
    });

    // Mount VideoBarTools OUTSIDE WholeScreenTestHost (matching how Lens mounts HeaderRightControls
    // outside WholeScreenOwnerContext).
    const { container, rerender } = render(
      <div>
        <div data-testid="host-header-bar">
          <VideoBarTools
            pane={{ id: "video-pane-1", params: { projectId: "proj-1" } }}
            paneId="video-pane-1"
          />
        </div>
        <WholeScreenTestHost active={true} surfaceId="video-pane-1">
          <VideoEditor initialProjects={fixture} paneId="video-pane-1" projectScope="proj-1" />
        </WholeScreenTestHost>
      </div>,
    );

    const leftRail = container.querySelector('[data-lens-left-rail="true"]') as HTMLElement;
    const rightSide = container.querySelector('[data-lens-right-side="true"]') as HTMLElement;
    const headerBar = screen.getByTestId("host-header-bar");
    expect(leftRail).toBeTruthy();
    expect(rightSide).toBeTruthy();

    // All 4 left and 4 right tabs are hosted in Lens's rails; internal side panels are removed.
    expect(
      within(leftRail).getAllByRole("tab").map((t) => t.textContent),
    ).toEqual(["Clips", "Sound", "Lookbook", "Storyboard"]);
    expect(
      within(rightSide).getAllByRole("tab").map((t) => t.textContent?.replace(/\d+$/, "").trim()),
    ).toEqual(["Changes", "Look", "Text", "Mixer"]);
    expect(container.querySelector(".lv-left")).toBeNull();
    expect(container.querySelector(".lv-right")).toBeNull();

    // Film name is published to the tab header descriptor, and bar tools outside owner context expose Export + Undo.
    expect(headerHandle.getSnapshot()?.title).toBe("Context trees");
    expect(within(headerBar).getByRole("button", { name: "Export" })).toBeTruthy();
    expect(within(headerBar).getByRole("button", { name: "Undo" })).toBeTruthy();

    // Choosing a sound track opens Mixer in Lens's right side; Titles opens Text; Picture opens Look.
    fireEvent.click(screen.getByRole("button", { name: "Voice" }));
    expect(within(rightSide).getByRole("tab", { name: "Mixer" }).getAttribute("aria-selected")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Titles" }));
    expect(within(rightSide).getByRole("tab", { name: "Text" }).getAttribute("aria-selected")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Picture" }));
    expect(within(rightSide).getByRole("tab", { name: "Look" }).getAttribute("aria-selected")).toBe("true");

    // Dragging a clip from Clips hosted in Lens's left rail onto the timeline creates a new layer
    // across the portal boundary and opens Look in Lens's right side.
    fireEvent.click(screen.getByRole("button", { name: "Voice" }));
    expect(within(rightSide).getByRole("tab", { name: "Mixer" }).getAttribute("aria-selected")).toBe("true");
    const clipTile = within(leftRail).getByRole("button", { name: /Branch/ });
    const dropZone = container.querySelector('[data-drop-new-picture="true"]') as HTMLElement;
    const dragBag: Record<string, string> = {};
    const dt = {
      types: ["application/x-lens-video-clip"],
      setData: (k: string, v: string) => {
        dragBag[k] = v;
      },
      getData: (k: string) => dragBag[k] ?? "",
      effectAllowed: "copy",
      dropEffect: "copy",
    };
    fireEvent.dragStart(clipTile, { dataTransfer: dt });
    fireEvent.dragOver(dropZone, { dataTransfer: dt });
    fireEvent.drop(dropZone, { dataTransfer: dt });
    expect(screen.getByRole("button", { name: "Branch" })).toBeTruthy();
    expect(within(rightSide).getByRole("tab", { name: "Look" }).getAttribute("aria-selected")).toBe("true");

    // Capture the live <video> element and scrub/zoom before leaving whole-screen mode.
    const liveVideo = container.querySelector(".lv-film video") as HTMLVideoElement;
    const zoomInput = screen.getByLabelText("Timeline zoom") as HTMLInputElement;
    fireEvent.change(zoomInput, { target: { value: "2.5" } });
    fireEvent.keyDown(screen.getByRole("slider", { name: "Playhead" }), { key: "ArrowRight", shiftKey: true });
    const frameBeforeEsc = Number(screen.getByRole("slider", { name: "Playhead" }).getAttribute("aria-valuenow"));

    // Simulate Esc returning to a normal pane: same <video> instance, same frame, same zoom, internal rails back,
    // and host bar tools hide cleanly while outside owner context.
    rerender(
      <div>
        <div data-testid="host-header-bar">
          <VideoBarTools
            pane={{ id: "video-pane-1", params: { projectId: "proj-1" } }}
            paneId="video-pane-1"
          />
        </div>
        <WholeScreenTestHost active={false} surfaceId="video-pane-1">
          <VideoEditor initialProjects={fixture} paneId="video-pane-1" projectScope="proj-1" />
        </WholeScreenTestHost>
      </div>,
    );

    expect(within(headerBar).queryByRole("button", { name: "Export" })).toBeNull();
    expect(container.querySelector(".lv-left")).toBeTruthy();
    expect(container.querySelector(".lv-right")).toBeTruthy();
    expect(container.querySelector(".lv-film video")).toBe(liveVideo);
    expect(Number(screen.getByRole("slider", { name: "Playhead" }).getAttribute("aria-valuenow"))).toBe(
      frameBeforeEsc,
    );
    expect((screen.getByLabelText("Timeline zoom") as HTMLInputElement).value).toBe("2.5");
  });

  it("scopes header descriptors and bar tool actions strictly to each exact pane even in the same project", () => {
    const filmAlpha = [
      createWorkspace({ ...sampleProject(), id: "film-alpha", name: "Alpha cut" }, true),
    ];
    const filmBeta = [
      createWorkspace({ ...sampleProject(), id: "film-beta", name: "Beta cut" }, true),
    ];
    const headerAlpha = createVideoHeaderFactory()({
      surfaceInstanceId: "pane-alpha",
      params: { projectId: "proj-shared" },
    });
    const headerBeta = createVideoHeaderFactory()({
      surfaceInstanceId: "pane-beta",
      params: { projectId: "proj-shared" },
    });
    const headerUnknown = createVideoHeaderFactory()({
      surfaceInstanceId: "pane-unregistered",
      params: { projectId: "proj-shared" },
    });

    render(
      <div>
        <div data-testid="bar-alpha">
          <VideoBarTools
            pane={{ id: "pane-alpha", params: { projectId: "proj-shared" } }}
            paneId="pane-alpha"
          />
        </div>
        <div data-testid="bar-beta">
          <VideoBarTools
            pane={{ id: "pane-beta", params: { projectId: "proj-shared" } }}
            paneId="pane-beta"
          />
        </div>
        <div data-testid="bar-unknown">
          <VideoBarTools
            pane={{ id: "pane-unregistered", params: { projectId: "proj-shared" } }}
            paneId="pane-unregistered"
          />
        </div>
        <div data-testid="pane-alpha-host">
          <WholeScreenTestHost active={true} surfaceId="pane-alpha">
            <VideoEditor initialProjects={filmAlpha} paneId="pane-alpha" projectScope="proj-shared" />
          </WholeScreenTestHost>
        </div>
        <div data-testid="pane-beta-host">
          <WholeScreenTestHost active={true} surfaceId="pane-beta">
            <VideoEditor initialProjects={filmBeta} paneId="pane-beta" projectScope="proj-shared" />
          </WholeScreenTestHost>
        </div>
      </div>,
    );

    // Exact pane correlation in the same project: each header shows its own film, unknown pane never falls back.
    expect(headerAlpha.getSnapshot()?.title).toBe("Alpha cut");
    expect(headerBeta.getSnapshot()?.title).toBe("Beta cut");
    expect(headerUnknown.getSnapshot()?.title).toBe("Video");
    expect(within(screen.getByTestId("bar-unknown")).queryByRole("button")).toBeNull();

    // Clicking Export in pane-alpha's header bar toggles ONLY pane-alpha's export state, never pane-beta's.
    const exportAlpha = within(screen.getByTestId("bar-alpha")).getByRole("button", { name: "Export" });
    const exportBeta = within(screen.getByTestId("bar-beta")).getByRole("button", { name: "Export" });
    expect(exportAlpha.getAttribute("aria-expanded")).toBe("false");
    expect(exportBeta.getAttribute("aria-expanded")).toBe("false");

    fireEvent.click(exportAlpha);
    expect(exportAlpha.getAttribute("aria-expanded")).toBe("true");
    expect(exportBeta.getAttribute("aria-expanded")).toBe("false");
    expect(within(screen.getByTestId("pane-alpha-host")).getByRole("dialog", { name: "Export" })).toBeTruthy();
    expect(within(screen.getByTestId("pane-beta-host")).queryByRole("dialog", { name: "Export" })).toBeNull();
  });
});
