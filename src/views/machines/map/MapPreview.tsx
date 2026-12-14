import { useMemo } from "react";
import Box from "@mui/material/Box";

import { ForceLTR } from "../../../design-system/theme";
import { mapDots, mapEdgePaths, mapLayoutOf, mapLinkPaths, mapSize } from "./machineMap";
import type { MachineTree } from "./machineTree";
import { drawingSx } from "./mapStyle";

/**
 * The least room the drawing is fitted in, in drawing units: a machine of two states stays small, centred. A
 * `compact` preview (a tile of a folder's glimpse) takes less, so a small machine fills more of a small box.
 */
const MIN_WIDTH = 240;
const MIN_HEIGHT = 100;
const COMPACT_MIN_WIDTH = 140;
const COMPACT_MIN_HEIGHT = 60;

/**
 * **A machine's map, small** — the Map tab's drawing (`MachineMap.tsx`, the same layout and look, `mapStyle.ts`) shrunk
 * to fit its box whole, for a glance: a project's card in a folder's page. Nothing moves, nothing is active: the
 * main line is drawn in the primary colour, the other states and the lines as the map draws them; a small machine is
 * not blown up, but centred in room of {@link MIN_WIDTH} × {@link MIN_HEIGHT} at least. A picture only
 * (`aria-hidden`): what it shows is named by what it is in.
 */
export default function MapPreview({ tree, compact = false, testId }: { tree: MachineTree; compact?: boolean; testId: string }) {
  const drawing = useMemo(() => {
    const layout = mapLayoutOf(tree.root);
    const role = (id: string) => tree.nodes.get(id)!.role;
    const isFinal = (id: string) => tree.nodes.get(id)!.kind === "final";
    const main = new Set(tree.mainLine);
    return {
      ...mapSize(layout),
      tree: mapEdgePaths(layout, (id) => role(id) !== "unreached" && !main.has(id)),
      main: mapEdgePaths(layout, (id) => main.has(id)),
      links: mapEdgePaths(layout, (id) => role(id) === "unreached") + mapLinkPaths(layout, tree.links),
      rings: mapDots(layout, (id) => !isFinal(id)),
      finalRings: mapDots(layout, isFinal),
      plain: mapDots(layout, () => true),
      mainDots: mapDots(layout, (id) => main.has(id)),
    };
  }, [tree]);
  const width = Math.max(drawing.width, compact ? COMPACT_MIN_WIDTH : MIN_WIDTH);
  const height = Math.max(drawing.height, compact ? COMPACT_MIN_HEIGHT : MIN_HEIGHT);
  return (
    <ForceLTR sx={{ width: "100%", height: "100%" }}>
      <Box
        component="svg"
        aria-hidden="true"
        focusable="false"
        viewBox={`${(drawing.width - width) / 2} ${(drawing.height - height) / 2} ${width} ${height}`}
        preserveAspectRatio="xMidYMid meet"
        width="100%"
        height="100%"
        data-testid={testId}
        sx={drawingSx}
      >
        <path className="map-link" d={drawing.links} strokeWidth={1} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
        <path className="map-tree" d={drawing.tree} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
        <path className="map-trail" d={drawing.main} strokeWidth={2} vectorEffect="non-scaling-stroke" />
        <path className="map-ring" d={drawing.rings} strokeWidth={5.5} />
        <path className="map-ring" d={drawing.finalRings} strokeWidth={7.5} />
        <path className="map-plain" d={drawing.plain} strokeWidth={3.5} />
        <path className="map-active" d={drawing.mainDots} strokeWidth={3.5} />
      </Box>
    </ForceLTR>
  );
}
