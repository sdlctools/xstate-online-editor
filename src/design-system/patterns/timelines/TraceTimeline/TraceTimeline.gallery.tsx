import { formatDuration } from "../../../components/feedback";
import type { GalleryModule } from "../../../gallery/types";
import WithState from "../../../gallery/WithState";
import type { PatternSectionId } from "../../sections";
import TraceTimeline, { type TraceNode } from "./TraceTimeline";

const MIN = 60_000;
const HOUR = 60 * MIN;
const LABELS = { zoomIn: "Zoom in", zoomOut: "Zoom out", fit: "Fit", expandAll: "Expand all", collapseAll: "Collapse all" };
const LABELS_HE = { zoomIn: "הגדלה", zoomOut: "הקטנה", fit: "התאמה", expandAll: "פתיחת הכול", collapseAll: "סגירת הכול" };

const nodes = (locale: string): TraceNode[] => [
  {
    id: "build",
    label: "Build the thing",
    meta: "2 tries",
    state: "done",
    bars: [{ id: "build-bar", start: 0, end: 24 * MIN, state: "done", label: formatDuration(24 * MIN, locale) }],
    markers: [{ id: "m-checkpoint", at: 24 * MIN, state: "done", shape: "diamond", label: "Checkpoint passed" }],
    children: [
      {
        id: "build-1",
        label: "First try",
        state: "failed",
        bars: [{ id: "b1-bar", start: 0, end: 10 * MIN, state: "failed", label: formatDuration(10 * MIN, locale) }],
        markers: [],
        children: [],
      },
      {
        id: "build-2",
        label: "Second try — ניסיון שני",
        state: "running",
        bars: [{ id: "b2-bar", start: 12 * MIN, end: null, state: "running", waits: [{ start: 16 * MIN, end: 20 * MIN }] }],
        markers: [
          { id: "m-gate", at: 16 * MIN, state: "waiting", shape: "square", label: "Waiting for input" },
          { id: "m-decision", at: 26 * MIN, state: "done", shape: "circle", label: "Signed off" },
          { id: "m-join", at: 28 * MIN, state: "done", shape: "triangle", label: "Joined" },
          { id: "m-note", at: 29 * MIN, state: "idle", label: "Note" },
        ],
        children: [{ id: "build-2-x", label: "Nested step", state: "idle", bars: [], markers: [] }],
      },
    ],
  },
  {
    id: "ship",
    label: "Ship it",
    state: "waiting",
    bars: [{ id: "ship-bar", start: 9 * HOUR, end: 9 * HOUR + 10 * MIN, state: "waiting" }],
    markers: [],
  },
];

const HEBREW: TraceNode[] = [
  {
    id: "he-a",
    label: "הכנת הנתונים",
    state: "done",
    bars: [{ id: "he-a-bar", start: 0, end: 18 * MIN, state: "done", label: formatDuration(18 * MIN, "he") }],
    markers: [{ id: "he-m", at: 18 * MIN, state: "done", shape: "diamond", label: "נקודת ביקורת" }],
    children: [{ id: "he-a-1", label: "קריאת הקבצים", state: "done", bars: [{ id: "he-a1-bar", start: 0, end: 8 * MIN, state: "done" }], markers: [] }],
  },
  {
    id: "he-b",
    label: "חישוב",
    state: "running",
    bars: [{ id: "he-b-bar", start: 20 * MIN, end: null, state: "running" }],
    markers: [],
  },
];

const gallery: GalleryModule<PatternSectionId> = {
  section: "timelines",
  title: "TraceTimeline",
  demos: [
    {
      name: "Three levels, a running bar, a retry, hatched waits, every marker shape, a long idle gap",
      render: () => (
        <WithState initial={{ expanded: new Set(["build", "build-2"]), selected: "build-2" as string | null }}>
          {(state, setState) => (
            <TraceTimeline
              nodes={nodes("en")}
              range={{ start: 0, end: 9 * HOUR + 30 * MIN }}
              now={30 * MIN}
              nowLabel="Now"
              expanded={state.expanded}
              onExpandedChange={(next) => setState({ ...state, expanded: next })}
              selectedId={state.selected}
              onSelect={(id) => setState({ ...state, selected: id })}
              ariaLabel="Traces"
              hint="Arrow keys to move, plus and minus to zoom, 0 to fit."
              labels={LABELS}
              locale="en"
              testId="gallery-trace"
            />
          )}
        </WithState>
      ),
    },
    {
      name: "Collapsed, nothing selected",
      render: () => (
        <WithState initial={{ expanded: new Set<string>(), selected: null as string | null }}>
          {(state, setState) => (
            <TraceTimeline
              nodes={nodes("en")}
              range={{ start: 0, end: 60 * MIN }}
              expanded={state.expanded}
              onExpandedChange={(next) => setState({ ...state, expanded: next })}
              selectedId={state.selected}
              onSelect={(id) => setState({ ...state, selected: id })}
              ariaLabel="Traces"
              hint="Arrow keys to move."
              labels={LABELS}
              locale="en"
              testId="gallery-trace-collapsed"
            />
          )}
        </WithState>
      ),
    },
    {
      name: "Hebrew words and units",
      render: () => (
        <WithState initial={{ expanded: new Set(["he-a"]), selected: "he-a" as string | null }}>
          {(state, setState) => (
            <TraceTimeline
              nodes={HEBREW}
              range={{ start: 0, end: 40 * MIN }}
              now={32 * MIN}
              nowLabel="עכשיו"
              expanded={state.expanded}
              onExpandedChange={(next) => setState({ ...state, expanded: next })}
              selectedId={state.selected}
              onSelect={(id) => setState({ ...state, selected: id })}
              ariaLabel="מעקבים"
              hint="חיצים לתנועה, פלוס ומינוס להגדלה, 0 להתאמה."
              labels={LABELS_HE}
              locale="he"
              testId="gallery-trace-he"
            />
          )}
        </WithState>
      ),
    },
  ],
};

export default gallery;
