/**
 * UI chrome — the app shell's brand, navigation labels, page names, the
 * screens' words and the accessible names of controls. `he.ts` is typed
 * against this object, so a key added here and forgotten there is a compile
 * error.
 */
const en = {
  app: {
    brandText: "Settle",
    /** The site's description — every page's `<meta name="description">` with none of its own (`views/main/DocumentHead.tsx`). */
    description: "Settle's Runtime v2: an XState machine written, drawn and run, seen from any of its actors.",
  },
  nav: {
    ariaLabel: "Main navigation",
    toggleColorMode: "Toggle light and dark mode",
    switchLanguage: "Switch language",
    /**
     * The language switch's question while a screen holds unsaved work: the
     * language is in the address, so switching makes the router anew and the
     * screen remounts.
     */
    switchLanguageConfirm: {
      title: "Switch language?",
      message: "Switching language reloads the screen — unsaved changes will be lost.",
      confirm: "Switch",
      cancel: "Stay",
    },
    /** A folder that is a page of its own: its chevron, beside its name. */
    openFolder: "Open {{name}}",
    closeFolder: "Close {{name}}",
    /** Runtime v2, the home page. */
    machinesRuntimeV2: "Runtime v2",
    /** The kind of an example named by its own title (a Settle machine's, data): never shown, the title is. */
    example: "Example",
    folders: {
      /** Runtime v2's examples, a route each, in their folders (`views/machines/runtime-v2/exampleNav.ts`). */
      examples: "Examples",
    },
    settingsAppearance: "Appearance",
  },
  shell: {
    skipToMain: "Skip to main content",
    openNav: "Open navigation",
    collapseNav: "Collapse navigation",
    settings: "Settings",
    expandNav: "Expand navigation",
  },
  /** Each language's name in this catalog's language — the language switch's list. */
  language: {
    en: "English",
    he: "Hebrew",
  },
  /** Every screen's name — its route's `handle.title`: the page title, the `main` landmark's name and its `h1`. */
  pages: {
    machinesRuntimeV2: "Runtime v2",
    settings: "Settings",
    notFound: "Page not found",
  },
  notFound: {
    message: "There is no page at this address.",
    home: "Go to the home page",
  },
  /** The machines (`views/machines/`): Runtime v2 and the playground parts it is built from. */
  machines: {
    /** The Linear view (`views/machines/linear/`): the machine along its main path, branches and substates under it. */
    linear: {
      label: "The machine's main path: {{count}} steps",
      none: "No main path: the machine has no states.",
      source: {
        explicit: "Main path: the machine's meta.mainPath",
        tags: "Main path: the states tagged main",
        auto: "Main path: from the initial state, each state's first transition",
      },
      status: {
        done: "Done",
        current: "Current",
        pending: "Not reached",
        finished: "Finished",
      },
      inside: "Inside {{state}}",
      exits: "Other ways out of {{state}}",
      branches: "Off the path from {{state}}",
      returnTo: "↩ to {{state}}",
      to: "→ to {{state}}",
      from: "from {{state}}",
      via: "via {{state}}",
      more: "{{count}} more",
      fewer: "Fewer",
      anyState: "In any state",
      unplaced: "Not reached from the main path",
      rows: {
        main: "Main path",
        level: "Level {{depth}}",
        branches: "Branches",
      },
      send: "Send {{event}}",
    },
    map: {
      title: "Map",
      toolbar: "Map controls",
      label: "The machine as a tree: the main path along the top, substates and branches below, the way to the current state highlighted",
      here: "The current state",
      zoomIn: "Zoom in",
      zoomOut: "Zoom out",
      fullScreen: "Open the map full screen",
      fit: "Fit the whole machine",
      close: "Close the map",
      mouseHint: "Scroll to zoom, drag to move",
      showLabels: "Show the labels",
      showEvents: "Show the events",
      zoomToRead: "Zoom in to read the states",
      zoomToReadEvents: "Zoom in to read the events",
      zoomToReadAll: "Zoom in to read the states and the events",
      send: "Send {{event}} to go to {{state}}",
      centre: "Centre on {{state}}",
      states_one: "{{count}} state",
      states_two: "{{count}} states",
      states_other: "{{count}} states",
      links_one: "{{count}} other transition (dashed)",
      links_two: "{{count}} other transitions (dashed)",
      links_other: "{{count}} other transitions (dashed)",
    },
    /** The Playground (`views/machines/playground/`): an XState machine written, drawn and run, after Stately's editor. */
    playground: {
      code: {
        title: "Code",
        label: "The machine's code",
        examples: "Examples",
        exampleStarter: "Starter: states, a guard, a parent",
        exampleOrchestrator: "Orchestrator: invoke, timeout, retries, parallel",
        compiledModule: "TypeScript module: {{count}} states",
        compiledJson: "JSON config: {{count}} states",
        errorTitle: "The code doesn't compile",
        place: "Line {{line}}, column {{column}}",
        placeLine: "Line {{line}}",
        lastGood: "The chart shows the last machine that compiled.",
      },
      errors: {
        empty: "Nothing to compile: write a machine, or pick an example.",
        notObject: "A JSON machine is an object with its id, initial state and states.",
        noMachine: "No machine is exported: export const machine = setup({ … }).createMachine({ … }).",
        badImport: "Only xstate can be imported here, not “{{module}}”.",
      },
      chart: {
        title: "Statechart",
        label: "The statechart: {{count}} states; active: {{active}}",
        layingOut: "Laying out the chart…",
        layoutFailed: "The chart could not be laid out: {{error}}",
        send: "Send {{event}}",
        view: "Chart view",
        statechart: "Statechart",
        linear: "Linear",
        none: "No machine yet: the code has never compiled.",
        zoom: {
          toolbar: "Zoom",
          in: "Zoom in (+)",
          out: "Zoom out (-)",
          reset: "Zoom {{percent}}%: back to 100% (0)",
          fit: "Fit the whole diagram in the pane",
          viewport: "The diagram: + and - zoom, 0 back to 100%, Ctrl or ⌘ with the wheel zooms, drag to move",
        },
      },
      panel: {
        noState: "Not running",
        status: {
          active: "Active",
          done: "Done",
          error: "Error",
          stopped: "Stopped",
        },
        events: "Events",
        noEvents: "No event can move it now.",
        payload: "Payload for the next event (JSON object)",
        payloadHint: "Merged into the event. Left empty, the module's sample payload is sent, if it has one.",
        payloadInvalid: "Not a JSON object: events are sent without it.",
        back: "Back",
        reset: "Reset",
        log: "Event log",
        error: "The machine stopped on an error",
        children: "Child actors",
        noChildren: "No child actor.",
        contextLabel: "The context",
        snapshot: {
          intro: "The persisted snapshot is all a server needs to carry this machine over a restart: save it, go on or reset, then restore it.",
          save: "Save",
          restore: "Restore",
          copy: "Copy as JSON",
          saved: "Saved snapshot:",
          none: "No snapshot saved yet.",
          savedToast: "Snapshot saved",
          copied: "Snapshot copied",
          copyFailed: "The snapshot couldn't be copied",
          restoreFailed: "This machine couldn't restore the saved snapshot",
          current: "The current snapshot",
        },
      },
    },
    /** The tabbed Playground (`views/machines/playground-tabs/`): the same machine, a tab per view, the controls in a sidebar beside them. */
    playgroundTabs: {
      tabs: {
        code: "Code",
        graph: "Graph",
        map: "Map",
        status: "Status",
        context: "Context",
        snapshot: "Snapshot",
      },
      sidebar: {
        label: "Controls sidebar",
        collapse: "Collapse the sidebar",
        expand: "Expand the sidebar",
        resize: "Resize the sidebar",
      },
      controls: {
        label: "Controls",
        collapse: "Collapse the controls",
        expand: "Expand the controls",
        eventsCount_one: "{{count}} event available",
        eventsCount_two: "{{count}} events available",
        eventsCount_other: "{{count}} events available",
      },
      /** The examples' folders, in the shell's sidebar under Examples (`exampleTree.ts`). */
      examples: {
        folders: {
          basics: "Basics",
          orchestration: "Orchestration",
          settle: "Settle machines",
          runtime: "Runtime v1",
          runtimeV2: "Runtime v2",
        },
      },
      status: {
        state: "State",
        status: "Status",
      },
    },
    /** Runtime v1 (`views/machines/runtime-v1/`): the tabbed Playground, seen from any actor of the machine. */
    runtimeV1: {
      tabsLabel: "Runtime views",
      actor: {
        label: "Actor",
        /** The root machine in the picker; `id` is its machine's id (data). */
        root: "{{id}} (root)",
        hint: "The Graph, Map, Status and Context tabs and the controls show the actor picked here.",
      },
      examples: {
        draft: "Draft: the issue, its agents and the permission broker",
      },
    },
    /**
     * Runtime v2 (`views/machines/runtime-v2/`): Runtime v1 with a reworked draft, its controls grouped by the events'
     * namespaces. The actor picker and the tabs' label are Runtime v1's strings.
     */
    runtimeV2: {
      subtitle: "The issue flow reworked: namespaced events, one station at the root that every run goes through, gates as parallel prerequisites. Pick the station to move the world.",
      examples: {
        draft: "Draft: the station, gates and runs by request",
      },
      controls: {
        showInternal: "Show internal events",
        /** Under the switch while it is off. */
        internalHidden_one: "{{count}} event machines send each other is hidden",
        internalHidden_two: "{{count}} events machines send each other are hidden",
        internalHidden_other: "{{count}} events machines send each other are hidden",
        /** The heading over the events outside the EVENTS.* convention. */
        other: "Other events",
      },
    },
  },
  settings: {
    appearance: {
      intro: "Choose how the app looks. A theme restyles every screen at once and is remembered on this device.",
      theme: "Theme",
      /** Each registered theme's name — its `labelKey` (`design-system/themes/`). */
      themes: {
        default: "Default",
        "high-contrast": "High contrast",
        console: "Console",
      },
      modeNote: "Every theme has a light and a dark version; the switch in the header moves between them.",
      colorMode: "Color mode",
      light: "Light",
      dark: "Dark",
      system: "System",
      language: "Language",
    },
  },
};

export default en;
