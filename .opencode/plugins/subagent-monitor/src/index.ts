import { Plugin } from "@opencode/plugin"

// Server part: minimal anchor so the TUI part autoloads with the package.
// All monitoring logic lives in the TUI part, which reads session data
// directly from the connected server.
export default Plugin.define({
  id: "arborea.subagent-monitor",
  async setup() {},
})
