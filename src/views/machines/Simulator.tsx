import { useEffect, useEffectEvent, useState } from "react";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import { useSelector } from "@xstate/react";
import { createActor } from "xstate";

import CasesPanel from "./CasesPanel";
import DecisionLine from "./DecisionLine";
import Diagrams from "./Diagrams";
import FactsPanel from "./FactsPanel";
import MoveLog from "./MoveLog";
import Player from "./Player";
import {
  firedRecorder,
  makeMachine,
  sendFacts,
  type FactValue,
  type MachineCase,
  type MachineDef,
  type MachineTrace,
  type Move,
  type NamedFacts,
  type SimActor,
  type SimMachine,
} from "./engine";

/** The log keeps this many moves. */
const LOG_SIZE = 200;
/** A playing trace steps every this many milliseconds. */
const PLAY_STEP_MS = 900;

type Session = {
  actor: SimActor;
  /** The named facts last sent. */
  named: NamedFacts | null;
  /** Newest first. */
  log: Move[];
  /** The case last picked, while its facts (or a switch's change of them) are what the machine holds. */
  caseN: number | null;
  /** The trace in the player, and the snapshot it is at (from 0). */
  traceId: string | null;
  step: number;
};

type Runtime = { machine: SimMachine; fired: string[] };

/** A fresh session: a new actor, fed the first supported case (if any). Built once, in a state initialiser. */
function firstSession(def: MachineDef, { machine, fired }: Runtime): Session {
  const actor = createActor(machine).start();
  const first = def.cases.find((c) => c.supported);
  if (first === undefined) return { actor, named: null, log: [], caseN: null, traceId: null, step: -1 };
  const move = sendFacts(actor, fired, first.named, { kind: "case", n: first.n }, null);
  return { actor, named: first.named, log: [move], caseN: first.n, traceId: null, step: -1 };
}

/**
 * **The simulator** for one machine (ported from `sim/src/App.jsx`'s `Sim`): drive it by cases, by facts (three-way
 * switches) or by a trace (the player); watch it on the diagrams, read its decision, and every move in the log.
 *
 * One XState actor holds the machine (`useSelector` reads its state and decision); the player swaps in a fresh
 * actor fed snapshots 1..i. Three columns on a wide window — cases, the machine, the facts — stacking as it narrows.
 */
export default function Simulator({ def }: { def: MachineDef }) {
  const [runtime] = useState<Runtime>(() => {
    const fired: string[] = [];
    return { fired, machine: makeMachine(def, firedRecorder(fired)) };
  });
  const [session, setSession] = useState<Session>(() => firstSession(def, runtime));
  const [playing, setPlaying] = useState(false);
  const state = useSelector(session.actor, (s) => String(s.value));
  const decision = useSelector(session.actor, (s) => s.context.decision);
  const trace = def.traces.find((x) => x.id === session.traceId) ?? null;

  function pickCase(c: MachineCase) {
    if (!c.supported) return;
    const move = sendFacts(session.actor, runtime.fired, c.named, { kind: "case", n: c.n }, session.named);
    setPlaying(false);
    setSession({ ...session, named: c.named, log: [move, ...session.log].slice(0, LOG_SIZE), caseN: c.n, traceId: null, step: -1 });
  }

  function setFact(fact: string, value: FactValue) {
    if (session.named === null) return;
    const next: NamedFacts = { ...session.named, facts: { ...session.named.facts, [fact]: value } };
    const move = sendFacts(session.actor, runtime.fired, next, { kind: "fact", fact, value }, session.named);
    setSession({ ...session, named: next, log: [move, ...session.log].slice(0, LOG_SIZE) });
  }

  // The player: a fresh actor fed snapshots 0..i (pure: stepping back is replaying less).
  function goTo(t: MachineTrace, i: number) {
    const actor = createActor(runtime.machine).start();
    const log: Move[] = [];
    let prev: NamedFacts | null = null;
    for (let j = 0; j <= i; j++) {
      log.unshift(sendFacts(actor, runtime.fired, t.snapshots[j], { kind: "trace", trace: t.id, snapshot: j + 1 }, prev));
      prev = t.snapshots[j];
    }
    // The actor it replaces is done with.
    session.actor.stop();
    setSession({ actor, named: t.snapshots[i], log, caseN: null, traceId: t.id, step: i });
  }

  function pickTrace(id: string) {
    const t = def.traces.find((x) => x.id === id);
    setPlaying(false);
    if (t === undefined) setSession({ ...session, traceId: null, step: -1 });
    else goTo(t, 0);
  }

  // Playing: a step every PLAY_STEP_MS until the trace's last snapshot, where it stops by itself.
  const atEnd = trace === null || session.step >= trace.snapshots.length - 1;
  const advance = useEffectEvent(() => {
    if (trace === null) return;
    const next = session.step + 1;
    goTo(trace, next);
    if (next >= trace.snapshots.length - 1) setPlaying(false);
  });
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => advance(), PLAY_STEP_MS);
    return () => clearTimeout(timer);
  }, [playing, session.step]);

  return (
    <Box
      sx={{
        display: "grid",
        gap: 2,
        alignItems: "start",
        gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(260px, 1fr) minmax(0, 2fr)", xl: "minmax(280px, 1fr) minmax(0, 2.4fr) minmax(280px, 1fr)" },
        gridTemplateAreas: { xs: '"cases" "machine" "facts"', md: '"cases machine" "facts machine"', xl: '"cases machine facts"' },
        gridTemplateRows: { md: "auto 1fr", xl: "auto" },
      }}
    >
      <Box sx={{ gridArea: "cases", minWidth: 0 }}>
        <CasesPanel def={def} picked={session.caseN} onPick={pickCase} />
      </Box>
      <Stack spacing={2} sx={{ gridArea: "machine", minWidth: 0 }}>
        <Diagrams def={def} current={state} log={session.log} />
        <DecisionLine state={state} decision={decision} />
        <Player
          traces={def.traces}
          trace={trace}
          step={session.step}
          playing={playing}
          onPick={pickTrace}
          onGo={(i) => trace !== null && goTo(trace, Math.max(0, Math.min(i, trace.snapshots.length - 1)))}
          onPlayingChange={(next) => setPlaying(next && !atEnd)}
        />
        <MoveLog log={session.log} />
      </Stack>
      <Box sx={{ gridArea: "facts", minWidth: 0 }}>
        <FactsPanel facts={def.facts} named={session.named} onSet={setFact} />
      </Box>
    </Box>
  );
}
