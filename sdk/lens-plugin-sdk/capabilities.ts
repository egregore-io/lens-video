/* Generated from Lens src/plugin/capabilities.ts by scripts/generate-plugin-sdk.mjs. Do not edit by hand. */
/**
 * Capabilities revision 1 — generated from the language-neutral plugin schema.
 *
 * Keep this wrapper so existing imports stay stable. Change the canonical
 * contract in `src/plugin/schema/lens-plugin-manifest.schema.json`, then
 * regenerate.
 */
export type { Capability, FixedCapability } from "./schema";
export {
  PLUGIN_CAPABILITIES,
  isCapability,
  isFixedCapability,
  isPluginOpenCapability,
} from "./schema";
