/**
 * UI chrome — the app shell's brand, navigation labels, page names, the
 * screens' words and the accessible names of controls. `he.ts` is typed
 * against this object, so a key added here and forgotten there is a compile
 * error.
 */
const en = {
  app: {
    brandText: "My App",
    /** The site's description — every page's `<meta name="description">` with none of its own (`views/main/DocumentHead.tsx`). */
    description: "A React and MUI app: a shell with a sidebar, light and dark themes, English and Hebrew, and a blog.",
    /** The words of the site's share image (`src/assets/share/default.png`), for a link preview. */
    shareImageAlt: "The app's mark: a blue tile with a grid of nine white squares.",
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
    /** A folder that is a page of its own (the Blog's): its chevron, beside its name. */
    openFolder: "Open {{name}}",
    closeFolder: "Close {{name}}",
    folders: {
      machines: "Machines",
      examples: "Examples",
      blog: "Blog",
      development: "Development",
      about: "About",
    },
    /** A Blog article's row: its own title is shown; this names the kind. */
    /** A machine's row under Machines: its own title is shown (data); this names the kind. */
    machine: "Machine",
    /** The Machines folder's first entry: the playground. */
    machinesPlayground: "Playground",
    /** Its second: the same playground in tabs. */
    machinesPlaygroundTabs: "Playground (tabs)",
    /** Its third: the agentic runtime's design page. */
    machinesRuntimeV1: "Runtime v1",
    /** Its fourth: the same, its draft reworked. */
    machinesRuntimeV2: "Runtime v2",
    blogArticle: "Article",
    items: "Items",
    newItem: "New item",
    designSystem: "Design system",
    themeEditor: "Theme editor",
    mdxArticles: "Articles (MDX editor)",
    mdxEditor: "MDX editor",
    about: "About",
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
    machines: "Machines",
    machine: "Machine",
    machinesPlayground: "Playground",
    machinesPlaygroundTabs: "Playground (tabs)",
    machinesRuntimeV1: "Runtime v1",
    machinesRuntimeV2: "Runtime v2",
    home: "Home",
    items: "Items",
    item: "Item",
    newItem: "New item",
    designSystem: "Design system",
    themeEditor: "Theme editor",
    mdxArticles: "Articles (MDX editor)",
    mdxEditor: "MDX editor",
    about: "About",
    blog: "Blog",
    settings: "Settings",
    privacy: "Privacy Policy",
    cookies: "Cookies Notice",
    notFound: "Page not found",
  },
  home: {
    intro: "A starting point: the shell, the themes, two languages and the tests are in place. Replace the examples with your own screens.",
  },
  placeholder: {
    notBuilt: "This screen is not built yet.",
  },
  notFound: {
    message: "There is no page at this address.",
    home: "Go to the home page",
  },
  /** The Machines section (`views/machines/`): Settle's declared machines and the simulator. */
  machines: {
    intro: "Settle's declared state machines — ordered rules over named facts — run in the browser by the engine's own evaluator.",
    listLabel: "Machines",
    none: "No machine data yet: run yarn machines, which reads the repository's machines folder.",
    counts: "{{states}} states · {{rules}} rules · {{cases}} cases · {{traces}} traces",
    open: "Open {{title}}",
    notFound: {
      title: "Machine not found",
      message: "No machine is named “{{id}}”.",
      back: "All machines",
    },
    /** The line under a machine's title: its states, its layers' rules, its facts. */
    summary: "{{states}} states · {{layers}} · {{facts}} facts",
    layerRules: "{{layer}}: {{count}} rules",
    cases: {
      title: "Cases",
      agreement: "{{agreed}} of {{supported}} agree with jq",
      filter: "Filter cases",
      clearFilter: "Clear the filter",
      listLabel: "Recorded cases",
      empty: "No case matches the filter.",
      agrees: "Agrees with jq",
      differsFromReference: "Agrees with jq; the reference decided another state",
      unsupported: "Not this machine's",
      differsOn: "Differs on {{fields}}",
    },
    facts: {
      title: "Facts",
      hint: "Set a fact; the machine settles at once.",
      none: "Pick a case or a trace to set its facts.",
      true: "true",
      false: "false",
      unknown: "unknown",
      stale: "Reasons come with a case's facts (text built from the raw facts in jq), so after a switch they can be stale. The decision itself is recomputed.",
    },
    diagram: {
      title: "Statechart",
      view: "View",
      layered: "Layered",
      ring: "Ring",
      linear: "Linear",
      edges: "Edges",
      edgesHere: "From here: what one fact changes",
      edgesOneFact: "Every one-fact move, labelled",
      edgesSeen: "The moves seen in the log",
      direction: "Direction",
      right: "Left to right",
      down: "Top to bottom",
      layingOut: "Laying out…",
      layeredLabel: "The statechart, layered: {{count}} states; the machine is in {{state}}",
      ringLabel: "The statechart as a ring: {{count}} states; the machine is in {{state}}",
      ringLegend: "{{count}} generated transitions (every state to every other, guarded “T is f(F)”)",
      parents: "parents: {{parents}}",
    },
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
    decision: {
      title: "Decision",
      state: "State",
      action: "Action",
      who: "Who",
      code: "Code",
      rule: "Rule",
      reason: "Reason",
    },
    player: {
      title: "Player",
      trace: "Trace",
      noTrace: "None (pick one of the shadow driver's traces)",
      traceOption: "{{id}} ({{count}} snapshots)",
      first: "First snapshot",
      back: "Previous snapshot",
      play: "Play",
      pause: "Pause",
      forward: "Next snapshot",
      position: "Snapshot {{step}} of {{count}}",
    },
    log: {
      title: "Move log",
      newestFirst: "Newest first.",
      empty: "No move yet.",
      stays: "stays in",
      rule: "rule",
      action: "action",
      firstSnapshot: "first snapshot: {{count}} facts set",
      sourceCase: "case {{n}}",
      sourceFact: "fact {{fact}} set to {{value}}",
      sourceTrace: "{{trace}}, snapshot {{snapshot}}",
    },
    /** The Playground (`views/machines/playground/`): an XState machine written, drawn and run, after Stately's editor. */
    playground: {
      subtitle: "Write an XState machine — TypeScript as Stately's Code tab exports it, or a JSON config — and run it: the statechart in the middle, the simulation at the side.",
      splitStart: "Resize the code",
      splitEnd: "Resize the simulation",
      code: {
        title: "Code",
        label: "The machine's code",
        examples: "Examples",
        exampleStarter: "Starter: states, a guard, a parent",
        exampleOrchestrator: "Orchestrator: invoke, timeout, retries, parallel",
        exampleSettle: "Settle: {{title}}",
        compiledModule: "TypeScript module: {{count}} states",
        compiledJson: "JSON config: {{count}} states",
        errorTitle: "The code doesn't compile",
        place: "Line {{line}}, column {{column}}",
        placeLine: "Line {{line}}",
        goTo: "Go to line {{line}}",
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
        send: "Send {{event}}",
        showPanel: "Show the simulation",
        fit: "Fit the chart to the pane",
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
        label: "Simulation",
        tabsLabel: "Simulation sections",
        hide: "Hide the simulation",
        currentState: "Current state",
        noState: "Not running",
        tabs: {
          simulate: "Simulate",
          context: "Context",
          snapshot: "Snapshot",
        },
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
    /** The tabbed Playground (`views/machines/playground-tabs/`): the same machine, a tab per view, the controls and the examples in a sidebar beside them. */
    playgroundTabs: {
      subtitle: "The Playground in tabs: the code, the graph, the actor's status, its context and its snapshot, with the controls and the examples always at hand beside them.",
      tabsLabel: "Playground views",
      tabs: {
        code: "Code",
        graph: "Graph",
        map: "Map",
        status: "Status",
        context: "Context",
        snapshot: "Snapshot",
      },
      sidebar: {
        label: "Controls and examples",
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
      examples: {
        label: "Examples",
        treeLabel: "Example folders",
        hint: "Arrow keys to move between the examples, right and left to open and close a folder, Enter to load an example.",
        collapse: "Collapse the examples",
        expand: "Expand the examples",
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
      subtitle: "The issue flow as a statechart whose states invoke actors: agent sessions, scripts and a permission broker. Pick an actor to see its chart and drive it.",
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

  /** The Examples section (`views/items/`): a list, a record's page and a form, over sample data. */
  items: {
    intro: "Sample data, to show a list, a record's own page and a form. Nothing here is saved.",
    columns: {
      name: "Name",
      status: "Status",
      updated: "Updated",
    },
    status: {
      draft: "Draft",
      active: "Active",
      archived: "Archived",
    },
    back: "Back to the items",
    notFound: "There is no item with this id.",
    details: {
      description: "Description",
      status: "Status",
      updated: "Updated",
    },
    form: {
      intro: "A form that holds unsaved work: leaving the page or switching the language asks first.",
      name: "Name",
      description: "Description",
      save: "Save",
      reset: "Clear",
      saved: "“{{name}}” would be saved now — this example keeps nothing.",
    },
  },
  /** The Blog (`views/blog/`): its chrome — the articles' own words are in their files. */
  blog: {
    title: "Blog",
    breadcrumbs: "Where this is in the Blog",
    folders: "Folders",
    articlesHeading: "Articles",
    articles_one: "{{count}} article",
    /** Hebrew's dual; English never picks it, but the catalogs keep the same keys. */
    articles_two: "{{count}} articles",
    articles_other: "{{count}} articles",
    openFolder: "Open {{name}}",
    noArticles: "No articles here yet",
    loading: "Loading the article…",
    missingTitle: "Not found",
    missingArticle: "There is no article at this address.",
    missingFolder: "There is no Blog folder at this address.",
    draft: "Draft",
    sections: "Sections",
    /** The article page's Edit, only under `yarn mdx-editor`. */
    editInEditor: "Edit in the MDX editor",
    onThisPage: "On this page",
    closeSections: "Close sections",
    expandSection: "Expand {{name}}",
    collapseSection: "Collapse {{name}}",
    published: "Published {{date}}",
    updated: "Updated {{date}}",
    view: { label: "View", list: "List", cards: "Cards" },
    lobby: {
      caption: "Every folder and article",
      hint: "Sort by a column from its header; open or close a folder with its arrow or its row.",
      columns: { title: "Title", tags: "Tags", languages: "Languages", date: "Published", updated: "Updated" },
      search: "Search the articles",
      clear: "Clear the search",
      noMatch: "No article matches the search",
      expandAll: "Expand all",
      collapseAll: "Collapse all",
      expand: "Expand {{name}}",
      collapse: "Collapse {{name}}",
      rowsPerPage: "Rows per page",
    },
    /** The words an article's document is drawn with (`mdxComponents.tsx`). */
    mdx: {
      code: "Code",
      table: "Table",
      taskDone: "Done:",
      taskOpen: "To do:",
      diagram: "Diagram",
      diagramSource: "Show the diagram's source",
      diagramError: "This diagram can't be drawn",
    },
  },
  about: {
    intro: "Built with React, TypeScript, Vite, MUI, react-router and i18next.",
    features: {
      title: "What is included",
      shell: "A header, a sidebar of folders that follows the route, and a drawer on narrow windows",
      languages: "English and Hebrew, with the language in the address and right-to-left mirroring",
      themes: "Three themes, each light and dark, checked for WCAG AA contrast",
      accessibility: "A skip link, page titles and headings, focus on navigation, and axe checks in the tests",
      tests: "Vitest with Testing Library: unit tests and rendered UI tests",
    },
    /** The heading over the legal pages' links — shown only in a build that has them (`views/legal/legalPages.ts`). */
    legal: "Privacy and cookies",
  },
  /** The footer (when `SHELL_OPTIONS.footer` is on): the name of its links' navigation. */
  footer: {
    legal: "Legal",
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
