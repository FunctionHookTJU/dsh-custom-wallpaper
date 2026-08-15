/**
 * dsh-plugin-custom-wallpaper — host half (intentionally minimal).
 *
 * This plugin is pure client-side: the UI, theme overrides, wallpaper layer
 * and persistence all live in `./client` (see package.json `dsh.client`).
 * The host half exists only so the profile's cordis loader has a valid
 * plugin entry to import; it provides nothing and registers nothing.
 */

/** Stable Cordis plugin name. */
const name = "custom-wallpaper";

/** No-op apply — all behavior is client-side. */
function apply() {}

export { apply, name };
