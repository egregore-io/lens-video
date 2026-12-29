/* Generated from Lens src/plugin/index.ts by scripts/generate-plugin-sdk.mjs. Do not edit by hand. */
export const LENS_PLUGIN_SDK_VERSION = "0.1.16" as const;
export const LENS_PLUGIN_SDK_SOURCE_DIGEST = "9b7adf8bae6a5c0c379b502ddc6e17259f1c18c36615e088a33d084dba6bf17e" as const;

export type { Capability, FixedCapability } from "./capabilities";
export {
  PLUGIN_CAPABILITIES,
  isCapability,
  isFixedCapability,
  isPluginOpenCapability,
} from "./capabilities";

export type {
  PluginId,
  PluginSlot,
  PluginChrome,
  SurfaceHeaderInset,
  RailBehavior,
  SurfaceSeat,
  RegionClaim,
  ActivationEvent,
  PluginRailContribution,
  PluginCommandContribution,
  PluginAgentToolContribution,
  PluginAgentToolEffect,
  PluginFileEditorContribution,
  PluginPanePickerContribution,
  PluginSettingContribution,
  PluginSurfaceContribution,
  MainPluginSurfaceContribution,
  OtherPluginSurfaceContribution,
  PluginContributes,
  SidecarRestartPolicy,
  SidecarHealthCheck,
  PluginSidecarDeclaration,
  PluginBackendDeclaration,
  RawPluginManifest,
  PluginManifest,
  PluginManifestValidationResult,
} from "./manifest";
export {
  AGENT_TOOL_EFFECTS,
  PLUGIN_ID_PATTERN,
  agentToolWireName,
  formatPluginGateError,
  pluginNamespace,
  validateRawPluginManifest,
} from "./manifest";

export type { PluginStorage } from "./storage";
export type { PluginEvents, EventStreamName, Unsubscribe } from "./events";
export type {
  PluginBackendInvoke,
  BackendInvokeArgs,
  BackendInvokeOptions,
  BackendVerb,
} from "./backend";

export type {
  PluginContext,
  PluginNav,
  PluginNavSurfacePlacement,
  Params,
  SurfaceRenderProps,
  SurfaceBindOptions,
  SurfaceHeaderControls,
  RailRenderProps,
  SurfaceRender,
  RailRender,
  FileEditorRender,
  CommandRun,
} from "./context";

export type {
  ContextRef,
  ContextScopeBinding,
  PaneContextBinding,
  PaneContextOpenSpec,
  PaneContextRef,
  PaneContextRequirement,
  SurfaceHeaderDescriptor,
  SurfaceHeaderFactory,
  SurfaceHeaderHandle,
  SurfaceHeaderInstance,
} from "./hostTypes";

export {
  MAX_WHOLE_SCREEN_LEFT_TABS,
  MAX_WHOLE_SCREEN_RIGHT_TABS,
  WholeScreenLeftTab,
  WholeScreenRightTab,
  canTakeWholeScreen,
  useWholeScreenActive,
  useWholeScreenLeftHosted,
  useWholeScreenRightControls,
  useWholeScreenRightHosted,
} from "./wholeScreen";
export type {
  WholeScreenLeftTabSpec,
  WholeScreenRightState,
  WholeScreenRightTabSpec,
} from "./wholeScreen";

export type { LensPlugin } from "./plugin";

export { PluginInteropError } from "./interopError";
export type { PluginInteropErrorCode } from "./interopError";
export type {
  InteropJson,
  InteropValueSchema,
  PluginInteropAPI,
  PluginInteropRequest,
  PluginInteropHandler,
  PluginInteropDeclaration,
  PluginInteropExport,
  PluginInteropOperation,
  PluginInteropDependency,
  PluginInteropCatalogEntry,
  PluginInteropCatalogPage,
} from "./interopTypes";

export { SettingsLookContext, useSettingsLook } from "./settingsLook";
export type { RowWords, SettingsLook } from "./settingsLook";

export {
  ColourField,
  InnerHead,
  NumberField,
  OneOf,
  OnOff,
  RowButton,
  RowGroup,
  RowTabs,
  SaveLine,
  SettingLine,
  StateWord,
  TextField,
} from "./settingRows";
export type { Choice } from "./settingRows";

export {
  MENTION_END,
  MENTION_START,
  MentionsContext,
  insertMention,
  isMentioned,
  mentionMatches,
  mentionQueryAt,
  mentionSpans,
  mentionedIn,
  useCommentMentions,
  useMentionsControl,
  withMentionOwner,
  withOwnerLead,
} from "./mentions";
export type {
  CommentMentionControl,
  MentionCandidate,
  MentionFieldElement,
  MentionKindProvider,
  MentionReach,
  StoredMention,
} from "./mentions";

export { createTestPluginContext } from "./testing";
export type { TestPluginHost } from "./testing";
