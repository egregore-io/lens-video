// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  createTestPluginContext,
  SettingsLookContext,
  validateRawPluginManifest,
} from "@lens/plugin";
import rawManifest from "../lens-plugin.json";
import plugin from "./index";

afterEach(cleanup);

describe("lens.video standalone activation", () => {
  it("validates lens-plugin.json and binds both declared surfaces through @lens/plugin", () => {
    const result = validateRawPluginManifest("lens.video", rawManifest);
    expect(result.error).toBeNull();
    expect(result.manifest).toBeTruthy();
    if (!result.manifest) return;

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
});
