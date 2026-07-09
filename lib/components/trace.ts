import { distance, layer_ref, route_hint_point } from "circuit-json"
import { z } from "zod"
import { point } from "../common/point"

export const portRef = z.union([
  z.string(),
  z.custom<{ getPortSelector: () => string }>(
    (v) =>
      typeof v === "object" &&
      v !== null &&
      "getPortSelector" in v &&
      typeof v.getPortSelector === "function",
  ),
])

const pcbPathPoint = point
  .extend({
    via: z.boolean().optional(),
    fromLayer: layer_ref.optional(),
    toLayer: layer_ref.optional(),
  })
  .superRefine((value, ctx) => {
    if (value.via) {
      if (!value.toLayer) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "toLayer is required when via is true",
          path: ["toLayer"],
        })
      }
    } else if (value.fromLayer || value.toLayer) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "fromLayer/toLayer are only allowed when via is true",
        path: ["via"],
      })
    }
  })

const pcbPath = z.array(z.union([pcbPathPoint, z.string()]))

const baseTraceProps = z.object({
  key: z.string().optional(),
  name: z.string().optional(),
  displayName: z.string().optional(),
  thickness: distance.optional(),
  width: distance.optional().describe("Alias for trace thickness"),
  schematicRouteHints: z.array(point).optional(),
  pcbRouteHints: z
    .array(route_hint_point)
    .optional()
    .describe(
      "WARNING: IGNORED by the capacity autorouter (the default `groupMode: \"subcircuit\"`). It is honored ONLY by the opt-in `sequential-trace` router, because it stays a prop and never becomes a `pcb_trace_hint` element, so the capacity SimpleRouteJson builder never sees it — no error, no effect. Under the capacity router use a `<tracehint>` (a `pcb_trace_hint`, position-only — via/to_layer are dropped) to nudge, or `pcbPath`/`pcbComb`/`pcbStraightLine` for deterministic copper (`pcbPath` is the only one that can force a via + landing layer). See core/docs/PCB_ROUTE_HINTS.md.",
    ),
  pcbPathRelativeTo: z
    .string()
    .optional()
    .describe(
      "Port selector (e.g. '.U1 > .pin1') that `pcbPath` coordinates are anchored to; defaults to the first connected port. Anchoring to a component's port makes a manual path travel with that component when it moves. \"board\" anchors numeric points to the board itself — board coordinates, no component transform.",
    ),
  pcbPath: pcbPath
    .optional()
    .describe(
      "Explicit manual PCB route — waypoints, real vias via `{ via: true, fromLayer, toLayer }`, and per-segment layer. Laid in the manual-trace phase BEFORE the autorouter and excluded from it, so it is deterministic and identical in both router modes (the only hint-like tool that can force a via and a landing layer under the capacity router). Coordinates anchor to `pcbPathRelativeTo`. See core/docs/PCB_ROUTE_HINTS.md.",
    ),
  pcbPaths: z
    .array(pcbPath)
    .optional()
    .describe("Multiple independent manual `pcbPath` routes for one trace."),
  routingPhaseIndex: z.number().nullable().optional(),
  pcbStraightLine: z
    .boolean()
    .optional()
    .describe("Draw a straight pcb trace between the connected points"),
  pcbComb: z
    .enum(["columnToColumn", "rowToColumn", "columnToRow", "rowToRow"])
    .optional()
    .describe(
      "Draw a fixed straight → 45° → straight comb trace between the connected pads; the value is <sourceLine>To<targetLine> (a COLUMN of pads escapes perpendicular in x, a ROW in y)",
    ),
  schDisplayLabel: z.string().optional(),
  schStroke: z.string().optional(),
  highlightColor: z.string().optional(),
  maxLength: distance.optional(),
  connectsTo: z.string().or(z.array(z.string())).optional(),
})

export const traceProps = z.union([
  baseTraceProps.extend({
    path: z.array(portRef),
  }),
  baseTraceProps.extend({
    from: portRef,
    to: portRef,
  }),
  baseTraceProps.extend({
    start: portRef,
    end: portRef,
  }),
])

export type TraceProps = z.input<typeof traceProps>
