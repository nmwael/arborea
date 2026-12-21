import { Plugin } from "@opencode/plugin/tui"
import { Show } from "solid-js"

type ChildInfo = {
  id: string
  title: string
  working: boolean
}

type MonitorState = {
  // parent session ID -> its child (subagent) sessions
  children: Record<string, ChildInfo[]>
}

const WORKING_RE = /busy|running|active|retry|pending/i
const THROTTLE_MS = 400

export default Plugin.define({
  id: "arborea.subagent-monitor.tui",
  setup(context) {
    const [state, setState] = context.storage.memory<MonitorState>("children", {
      initial: { children: {} },
    })

    const sessionIdOf = (session: Record<string, unknown>): string =>
      String(session.id ?? session.sessionID ?? "")

    const parentOf = (session: Record<string, unknown>): string | undefined => {
      const parent = session.parentID ?? session.parent_id
      return parent ? String(parent) : undefined
    }

    const recompute = () => {
      const sessions = (context.data.session.list() ?? []) as Array<
        Record<string, unknown>
      >
      const map: Record<string, ChildInfo[]> = {}
      for (const session of sessions) {
        const parent = parentOf(session)
        const id = sessionIdOf(session)
        if (!parent || !id) continue
        let working = false
        try {
          working = WORKING_RE.test(String(context.data.session.status(id)))
        } catch {
          working = false
        }
        const title = String(session.title ?? "").trim()
        const entry: ChildInfo = {
          id,
          title: title ? title.slice(0, 48) : "subagent",
          working,
        }
        ;(map[parent] ??= []).push(entry)
      }
      setState((draft) => {
        draft.children = map
      })
    }

    // Recompute on session/message activity, throttled: message.part events
    // stream constantly while a subagent works.
    let lastRun = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    const schedule = () => {
      const now = Date.now()
      const wait = Math.max(0, THROTTLE_MS - (now - lastRun))
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => {
        lastRun = Date.now()
        recompute()
      }, wait)
    }

    const stopEvents = context.data.listen(({ details }) => {
      const type = String((details as { type?: unknown })?.type ?? "")
      if (type.startsWith("session.") || type.startsWith("message.")) schedule()
    })

    recompute()

    const currentSessionId = (): string | undefined => {
      try {
        const route = context.ui.router.current() as
          | { type?: string; sessionID?: string }
          | undefined
        if (route?.type === "session" && route.sessionID) return route.sessionID
      } catch {
        // router not ready yet
      }
      return undefined
    }

    const stopSlot = context.ui.slot({
      append: "prompt.footer.status",
      render: ({ sessionID }) => {
        const kids = () => state().children[sessionID] ?? []
        return (
          <Show when={kids().length > 0}>
            <text fg={context.theme.text.base}>
              {`◉ ${kids().filter((k) => k.working).length}/${kids().length} subagents: ${kids()
                .slice(0, 3)
                .map((k) => k.title)
                .join(", ")}${kids().length > 3 ? "…" : ""}`}
            </text>
          </Show>
        )
      },
    })

    const stopKeymap = context.keymap.layer(() => ({
      mode: "global",
      priority: 10,
      commands: [
        {
          id: "arborea.subagents",
          title: "Show subagent status",
          group: "Arborea",
          palette: true,
          slash: { name: "subagents" },
          enabled: () => true,
          run: async () => {
            const sessionID = currentSessionId()
            const kids = (sessionID && state().children[sessionID]) || []
            if (kids.length === 0) {
              context.ui.toast.show({
                message: "No subagents running for this session",
                variant: "info",
                duration: 2000,
              })
              return
            }
            const choice = await context.ui.dialog.select({
              title: `Subagents (${kids.length})`,
              options: kids.map((k) => ({
                title: `${k.working ? "▶" : "·"} ${k.title}`,
                description: k.id,
                value: k.id,
              })),
            })
            if (choice) {
              context.ui.router.navigate({ type: "session", sessionID: choice })
            }
          },
        },
      ],
      bindings: ["arborea.subagents"],
    }))

    return () => {
      stopEvents()
      stopSlot()
      if (timer) clearTimeout(timer)
    }
  },
})
