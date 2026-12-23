/**
 * UI chrome — the app shell's brand, navigation labels, page names, the
 * screens' words and the accessible names of controls. `he.ts` is typed
 * against this object, so a key added here and forgotten there is a compile
 * error.
 */
const en = {
  app: {
    brandText: "xstate-online-editor",
    /** The site's description — every page's `<meta name="description">` with none of its own (`views/main/DocumentHead.tsx`). */
    description: "xstate-online-editor: a studio for XState projects, each machine written, drawn and run, seen from any of its actors.",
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
    /** A folder's ⋮ button, beside its row, opening its actions (`NavFolder.actions`). */
    folderActions: "Actions for {{name}}",
    /** A folder that is a page of its own: its chevron, beside its name. */
    openFolder: "Open {{name}}",
    closeFolder: "Close {{name}}",
    /** Runtime v2, the home page. */
    machinesRuntimeV2: "Runtime v2",
    /** The kind of a project named by its own title (data): never shown, the title is. */
    project: "Project",
    /** The kind of a project's file named by its path (data): never shown, the path is. */
    file: "File",
    /** The kind of a folder named by its own name (data: a folder of projects, a folder of a project's files): never shown. */
    folder: "Folder",
    /**
     * A project's file's tooltip (and its row's description) in the sidebar, when it says more than the path:
     * `file` is the path, `names` the exports that are machines (data), `count` how many.
     */
    fileHint: {
      machine_one: "{{file}} — defines a machine: {{names}}",
      machine_two: "{{file}} — defines {{count}} machines: {{names}}",
      machine_other: "{{file}} — defines {{count}} machines: {{names}}",
      entry: "{{file}} — the entry",
      entryMachine_one: "{{file}} — the entry, defines: {{names}}",
      entryMachine_two: "{{file}} — the entry, defines: {{names}}",
      entryMachine_other: "{{file}} — the entry, defines: {{names}}",
      unknown: "{{file}} — not checked for machines: it fails when run on its own",
    },
    folders: {
      /** The shipped example projects, a folder each, in folders (`views/machines/projects/projectNav.ts`). */
      examples: "Examples",
      /** The reader's own projects, their clones (`projectNav.ts`). */
      myProjects: "My projects",
      /** The projects of a folder on disk, under `yarn local` (`projectNav.ts`, `localFolder.ts`). */
      local: "Local folder",
      /** Its tooltip: `dir` is the folder's path on disk (data). */
      localHint: "Projects on disk, in {{dir}}",
      /** A line in it, and its tooltip, while the dev server doesn't answer: `command` is `yarn local`. */
      localDown: "The local server isn't answering — is {{command}} running?",
      /** A line in it when the server refused its list: `message` is the server's (English). */
      localRefused: "The local server refused the list: {{message}}",
      localLoading: "Reading the folder…",
      localEmpty: "No project here yet: clone an example into it.",
      /** My projects while it holds nothing. */
      myProjectsEmpty: "No project yet: clone an example into it.",
    },
    settingsAppearance: "Appearance",
  },
  shell: {
    skipToMain: "Skip to main content",
    openNav: "Open navigation",
    collapseNav: "Collapse navigation",
    settings: "Settings",
    expandNav: "Expand navigation",
    /** The header's link to the repository (`views/main/repository.ts`). */
    github: "xstate-online-editor on GitHub",
    /** The version badge beside the brand: a link to that version's release notes on GitHub. */
    releaseNotes: "Release notes for v{{version}}",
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
    /** Input (`views/machines/input/`): the tab of a machine that says what its input is. */
    input: {
      title: "Input",
      /** The tab's first line: what it is, and what is the Context tab's. */
      about: "What the machine is given when it starts; what it remembers while it runs is on Context.",
      /** The tab's mark, read after its name: the run has values of the reader's, or they were dropped. */
      mark: {
        yours: "(started with your values)",
        dropped: "(your values no longer fit)",
      },
      /** Beside the buttons, after either; and a notice on the other tabs, when the values chosen were dropped. */
      started: {
        yours: "Started again with your values",
        defaults: "Started again with the machine's defaults",
        none: "Started again with no input",
        dropped: "Your values no longer fit the machine and were dropped: see Input",
      },
      /** Over the form: what the run started with. */
      inUse: {
        defaults: "Started with the machine's defaults",
        none: "Started with no input: it needs values of yours",
        yours_one: "Started with {{count}} value of yours",
        yours_two: "Started with {{count}} values of yours",
        yours_other: "Started with {{count}} values of yours",
        edited: "{{now}}; your edits aren't in it yet",
      },
      submit: "Start again with this input",
      useDefaults: "Start with the machine's defaults",
      /** Beside both buttons: what they do to the run. */
      restarts: {
        fresh: "Either one starts the run again from the beginning.",
        events_one: "Either one starts the run again from the beginning: the {{count}} event you sent is lost.",
        events_two: "Either one starts the run again from the beginning: the {{count}} events you sent are lost.",
        events_other: "Either one starts the run again from the beginning: the {{count}} events you sent are lost.",
      },
      wrong_one: "Not started: {{count}} field needs another look.",
      wrong_two: "Not started: {{count}} fields need another look.",
      wrong_other: "Not started: {{count}} fields need another look.",
      dropped: {
        title: "Your values no longer fit",
        body: "The machine's input has changed, so they were dropped. What didn't fit:",
      },
      none: "Not given",
      /** A choice of several with none picked. */
      noneChosen: "none",
      optional: "optional",
      asJson: "as JSON",
      asLines: "one a line",
      whole: "The input",
      extra: "Other values",
      extraHelp: "more keys and their values, a JSON object",
      unchecked: "Not checked here: {{keywords}}.",
      range: { both: "{{min}} to {{max}}", min: "{{min}} or more", max: "{{max}} or less" },
      problems: {
        required: "It needs a value.",
        types: {
          object: "It must be an object.",
          array: "It must be a list.",
          string: "It must be a text.",
          integer: "It must be a whole number.",
          number: "It must be a number.",
          boolean: "It must be true or false.",
          null: "It must be null.",
        },
        choice: "It must be one of: {{than}}.",
        unknown: "The machine doesn't know it.",
        low: "It must be {{than}} or more.",
        high: "It must be {{than}} or less.",
        short: "Too short: at least {{than}} characters.",
        long: "Too long: at most {{than}} characters.",
        pattern: "It doesn't match the pattern {{than}}",
        few: "Too few: at least {{than}}.",
        many: "Too many: at most {{than}}.",
        twice: "The same one is there twice.",
        json: "This isn't valid JSON.",
        object: "It must be a JSON object.",
      },
    },
    /** The Context tab (`views/machines/playground-tabs/ContextTab.tsx`): what the actor remembers, in two views. */
    context: {
      views: { label: "Views of the context", tree: "Key-value", json: "JSON" },
      none: "This actor has no context: its machine keeps nothing while it runs.",
      /** Over the rows; the changed keys follow the last. */
      changed: {
        start: "As it started.",
        nothing: "The last event changed nothing here.",
        keys: "Changed with the last event:",
      },
      /** At a row's end. */
      marks: { new: "new", changed: "changed" },
      items_one: "{{count}} item",
      items_two: "{{count}} items",
      items_other: "{{count}} items",
      empty: { list: "empty list", object: "empty object", text: "empty text" },
      more_one: "Show all ({{count}} more character)",
      more_two: "Show all ({{count}} more characters)",
      more_other: "Show all ({{count}} more characters)",
      less: "Show less",
      copied: "Context copied",
      copyFailed: "The context couldn't be copied",
      notJson: "This context can't be written as JSON",
    },
    /** The Flow view (`views/machines/flow/`): who works in each step, what comes out, and where it goes back. */
    flow: {
      /** The toolbar's toggle, beside the zoom: rows that fit the pane, or one line. */
      wrap: "Wrap the main path into rows",
      label: "The machine as a flow: {{count}} steps on its main path",
      none: "No main path: the machine has no states.",
      now: {
        running: "Now: {{state}}",
        finished: "Finished at {{state}}",
        error: "Stopped on an error at {{state}}: {{error}}",
        idle: "Not running",
      },
      status: {
        current: "Now",
        visited: "Visited",
        coming: "Not reached yet",
        finished: "Finished",
      },
      /** Who works in a state: `meta.flow.who`, then what the view reads off a state that doesn't say. */
      who: {
        agent: "Agent",
        agents: "Agents",
        person: "Waits for you",
        script: "Script",
        job: "Job",
        timer: "Timer",
        runs: "Runs",
        waits: "Waits for an event",
        passes: "Passes through",
        inside: "Has steps inside",
        parallel: "In parallel",
        history: "Back to where it was",
        end: "End",
        stays: "Stays here",
      },
      inlineActor: "an actor written in place",
      gives: "What comes out: {{what}}",
      /** A card's chip: the model its agent runs on, as the machine says it ("opus · high"). */
      model: "Model: {{model}}",
      inside: "Inside {{state}}",
      /** An arrow's ends, for a screen reader (its words are on screen). */
      forward: "To {{state}}:",
      noForward: "Nothing leads straight to {{state}}",
      fromInside: "from {{states}}",
      into: "into {{states}}",
      back: "Going back",
      ahead: "Skipping ahead",
      backTo: "Back to {{target}}, from {{states}}:",
      aheadTo: "Ahead to {{target}}, from {{states}}:",
      taken: "taken",
      off: "Off the main path",
      mark: "{{words}}: to {{state}} ({{letter}})",
      from: "from {{states}}",
      fromAny: "from any state",
      to: "to {{states}}",
      goesBack: "back to {{states}}",
      unreached: "Nothing leads here",
      anywhere: "From any state",
      anywhereIn: "From any state in {{state}}",
      anyState: "Any state",
      others_one: "{{count}} more transition: inside a card, or staying where it is",
      others_two: "{{count}} more transitions: inside a card, or staying where they are",
      others_other: "{{count}} more transitions: inside a card, or staying where they are",
      stays: "stays",
      /** A label the actor can take now: its words, and the event it sends. */
      send: "{{words}}: send {{event}}",
      words: {
        any: "any other event",
        anyOf: "any {{name}} event",
        done: "done",
        failed: "failed",
        update: "an update",
        doneWho: "{{who}} done",
        failedWho: "{{who}} failed",
        updateWho: "an update from {{who}}",
        after: "after {{delay}}",
        afterSome: "after a while",
        always: "at once",
        if: "{{event}}, if {{guard}}",
        otherwise: "otherwise",
        eventOtherwise: "{{event}}, otherwise",
        inline: "a condition holds",
        not: "not {{guard}}",
        and: "and",
        or: "or",
      },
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
        errorTitle: "The code doesn't compile",
        lastGood: "The chart shows the last machine that compiled.",
      },
      /** The compile step's and the project loader's errors (`playground/compile.ts`, `projects/loader.ts`). */
      errors: {
        empty: "Nothing to compile: main.ts is empty. Write a machine, or open an example.",
        noMachine: "main.ts exports no machine: export const machine = setup({ … }).createMachine({ … }).",
        badImport: "Only xstate can be imported by name, not “{{module}}”; the project's own files are imported by a relative path (./events).",
        notFound: "No file of the project is “{{module}}”.",
        outside: "“{{module}}” is outside the project: a project imports only its own files.",
        noEntry: "The project has no main.ts: its entry exports the machine.",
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
        flow: "Flow",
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
        input: "Input",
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
        hint: "The tabs and the controls show this actor.",
      },
    },
    /**
     * Runtime v2 (`views/machines/runtime-v2/`): Runtime v1 with a reworked draft, its controls grouped by the events'
     * namespaces. The actor picker and the tabs' label are Runtime v1's strings.
     */
    runtimeV2: {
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
    /**
     * The projects (`views/machines/projects/`, `runtime-v2/ProjectCodePane.tsx`): the shipped examples, read only,
     * and the reader's own, their clones. A project's title and its files' names are data, shown as written.
     */
    /** A folder's page (`runtime-v2/FolderView.tsx`): its folders and its projects as cards. */
    folderView: {
      breadcrumbs: "Where the folder is",
      newFolder: "New folder",
      folders: "Folders",
      projects: "Projects",
      empty: "Nothing in this folder yet.",
      emptyMine: "Nothing in this folder yet: make a folder, or clone an example into it.",
      loading: "Loading the folder…",
      folderCount_one: "{{count}} folder",
      folderCount_two: "{{count}} folders",
      folderCount_other: "{{count}} folders",
      projectCount_one: "{{count}} project",
      projectCount_two: "{{count}} projects",
      projectCount_other: "{{count}} projects",
      emptyFolder: "Empty",
      states_one: "{{count}} state",
      states_two: "{{count}} states",
      states_other: "{{count}} states",
      previewLoading: "Drawing its map…",
      previewError: "Its code doesn't compile.",
    },
    projects: {
      readOnly: "A shipped example: read-only. Clone it to edit.",
      clone: "Clone",
      /** Under `yarn local`, Clone asks where the clone is kept (`ProjectDialogs.tsx`). */
      cloneTo: {
        title: "Clone to where?",
        label: "Keep the clone in",
        mine: "My projects",
        local: "Local folder",
        mineHelp: "In this browser (IndexedDB), and only in it.",
        /** Followed by the folder's path. */
        localHelp: "On disk, as a folder of its own in",
      },
      /** A Local folder project's troubles (`ProjectCodePane.tsx`); `command` is `yarn local`. */
      local: {
        down: "The local server isn't answering — is {{command}} running?",
        refused: "The local server refused to list the folder.",
        notSaved: "Not saved to the local folder",
        retry: "Retry",
        /** The open project changed on disk while typing waited to be saved: the disk's version won. */
        diskWon: "The project changed on disk: the files on disk are open now, and your last typing was dropped.",
        /** `problem` is the server's words (English). */
        notCloned: "Not cloned into the local folder: {{problem}}",
        notCopied: "Not copied: {{problem}}",
        notMoved: "Not moved in the local folder: {{problem}}",
      },
      /** A clone's first title; `title` is the example's. Then `cloneTitleN`, from 2. */
      cloneTitle: "{{title}} (yours)",
      cloneTitleN: "{{title}} (yours {{n}})",
      loading: "Loading the project…",
      compiled: "TypeScript project: {{count}} states",
      saving: "Saving…",
      saved: "Saved",
      menu: "Project actions",
      filesLabel: "The project's open files",
      /** After the entry's name in its tab. */
      entryMark: "(entry)",
      /** A file tab's close button (after the tabs, seen while it has the focus) and its ×'s tooltip. */
      closeFile: "Close {{file}}",
      /** The page's header, a trail: Examples › <group> › <project>, or My projects › <project> (`ProjectHeader.tsx`). */
      breadcrumbs: "Where the project is",
      editorLabel: "The code of {{file}}",
      /** While the editor (Monaco, a chunk of its own) loads, the first time the Code tab shows; and if it can't. */
      editorLoading: "Loading the editor…",
      editorFailed: "The editor couldn't be loaded. Reload the page to try again.",
      /** The error's button: it opens the file at that place. */
      errorPlace: "{{file}}, line {{line}}, column {{column}}",
      errorPlaceLine: "{{file}}, line {{line}}",
      errorFile: "Open {{file}}",
      cancel: "Cancel",
      reset: {
        action: "Reset changes",
        title: "Reset changes?",
        message: "Every file goes back to what it was when the project was made: changes undone, added files removed, deleted files restored.",
        confirm: "Reset",
      },
      newFile: {
        action: "New file",
        /** The + at the end of the tabs, on a shipped example (read only). */
        cloneFirst: "Clone it to add files",
        title: "New file",
        confirm: "Create",
        /** The folder it is made in: the project's own (`lib`), or its top. */
        folder: "Folder",
        top: "The project's top",
        placeholder: "utils.ts",
        help: "A / in the name makes folders too (lib/utils.ts).",
      },
      /** A folder of the project's own (`ProjectDialogs.tsx`), made empty, kept as on disk. */
      newFolder: {
        action: "New folder",
        title: "New folder in the project",
        confirm: "Create",
        in: "In folder",
        name: "Folder name",
        placeholder: "lib",
        help: "Folders separated by / make the ones on the way too (lib/guards).",
      },
      /** A folder of the project's own renamed where it is, all it holds going with it. `folder` is its path (data). */
      renameFolder: {
        action: "Rename folder…",
        title: "Rename a folder of the project",
        which: "Folder",
        name: "New name",
        help: "Everything in it goes with it.",
        helpDisk: "Everything in it goes with it, on disk too.",
        noSlash: "A name, not a path: no “/” (renaming leaves the folder where it is).",
        confirm: "Rename",
      },
      /** A folder of the project's own deleted, with all it holds. `folder` is its path (data). */
      deleteFolder: {
        action: "Delete folder…",
        title: "Delete a folder of the project",
        which: "Folder",
        messageEmpty: "{{folder}} is deleted: it holds no file.",
        message_one: "{{folder}} is deleted, with the file in it.",
        message_two: "{{folder}} is deleted, with the {{count}} files in it.",
        message_other: "{{folder}} is deleted, with the {{count}} files in it.",
        fromDisk: "They go from the project's folder on disk.",
        confirm: "Delete",
      },
      renameFile: {
        action: "Rename {{file}}",
        title: "Rename {{file}}",
        confirm: "Rename",
      },
      deleteFile: {
        action: "Delete {{file}}",
        title: "Delete {{file}}?",
        message: "The file is removed from the project. Reset changes brings back a file the project was made with.",
        /** A Local folder project's: there is no Reset changes. */
        messageLocal: "The file is deleted from the project's folder on disk.",
        confirm: "Delete",
      },
      renameProject: {
        action: "Rename project",
        title: "Rename project",
        label: "Name",
        confirm: "Rename",
        empty: "Give the project a name.",
      },
      /** A project into another folder of My projects (or of the local folder, on disk); `""` the top. */
      moveProject: {
        action: "Move to folder",
        title: "Move to folder",
        label: "Folder",
        confirm: "Move",
        help: "Folders separated by /, as deep as you like (team/drafts); empty for the top of My projects.",
        helpLocal: "Folders separated by /, as deep as you like (team/drafts); empty for the top of the local folder. The project's folder moves on disk.",
        same: "The project is in this folder already.",
      },
      /**
       * What is wrong with a folder's (or a project's) path, or why a place didn't take one (`projectPaths.ts`); `name`
       * is it, as typed. The same rules in the browser and on disk, so a folder made in one can be made in the other.
       */
      folder: {
        empty: "Give the folder a name.",
        invalid: "{{name}}: each folder's name starts with a letter or a digit, then letters, digits, \".\", \"_\" and \"-\" (64 at most).",
        tooDeep: "{{name}}: more than 8 folders deep.",
        same: "It is there already.",
        exists: "{{name}}: something of that name is there already.",
        intoItself: "{{name}}: a folder can't go into itself.",
        intoProject: "{{name}}: inside a project — a project's folders are its files'.",
        missing: "{{name}} isn't there any more.",
      },
      /** A place's refusal, in its words (English): `message`. */
      failed: "Not done: {{message}}",
      /** A folder's actions, in its ⋮ menu in the sidebar (`folderActions.ts`). */
      folderActions: {
        rename: "Rename folder",
        move: "Move folder",
        delete: "Delete folder",
      },
      /** Their questions (`FolderDialogs.tsx`); `folder` is a folder's name or path (data). */
      folderDialog: {
        newTitle: "New folder",
        newTitleIn: "New folder in {{folder}}",
        newHelp: "Folders separated by / make the ones on the way too (team/drafts).",
        name: "Folder name",
        create: "Create",
        renameTitle: "Rename {{folder}}",
        rename: "Rename",
        moveTitle: "Move {{folder}}",
        into: "Into folder",
        intoHelp: "Folders separated by /, as deep as you like (team/drafts); empty for the top.",
        move: "Move",
        deleteTitle: "Delete {{folder}}?",
        deleteMessage_one: "The folder and the project in it are deleted from this browser.",
        deleteMessage_two: "The folder and the {{count}} projects in it are deleted from this browser.",
        deleteMessage_other: "The folder and the {{count}} projects in it are deleted from this browser.",
        deleteMessageLocal_one: "The folder and the project in it are deleted from the local folder on disk; anything else in it stays.",
        deleteMessageLocal_two: "The folder and the {{count}} projects in it are deleted from the local folder on disk; anything else in it stays.",
        deleteMessageLocal_other: "The folder and the {{count}} projects in it are deleted from the local folder on disk; anything else in it stays.",
        delete: "Delete",
      },
      /** A project to another place, or a copy of it (`ProjectDialogs.tsx`), and a clone of an example. */
      transfer: {
        copyAction: "Copy to…",
        moveAction: "Move to…",
        cloneTitle: "Clone to where?",
        copyTitle: "Copy to where?",
        moveTitle: "Move to where?",
        clone: "Clone",
        copy: "Copy",
        move: "Move",
        folder: "Folder",
        folderHelp: "Folders separated by /, as deep as you like (team/drafts); empty for the top.",
      },
      deleteProject: {
        action: "Delete project",
        title: "Delete “{{title}}”?",
        message: "The project and its files are deleted from this browser. The example it was cloned from stays.",
        messageLocal: "The project's files are deleted from the local folder on disk; anything else in its folder stays.",
        confirm: "Delete",
      },
      /** A new folder's name in a project (`projectFiles.ts`' `folderNameProblem`). */
      folderName: {
        empty: "Give the folder a name.",
        invalid: "Use letters, digits, “.”, “_” and “-”, with folders separated by “/” (lib/guards) — never inside a file.",
        taken: "The project already has a folder or a file of that name.",
      },
      fileName: {
        label: "File name",
        empty: "Give the file a name.",
        invalid: "Use letters, digits, “.”, “_” and “-”, with folders separated by “/” (lib/utils.ts).",
        extension: "End the name with .ts, .mts, .js, .mjs or .json.",
        reserved: "{{name}} describes the project on disk: choose another name.",
        taken: "The project already has a file of that name.",
        same: "Type the file's new name.",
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
