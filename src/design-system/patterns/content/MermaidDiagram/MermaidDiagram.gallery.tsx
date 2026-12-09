import type { GalleryModule } from "../../../gallery/types";
import type { PatternSectionId } from "../../sections";
import MermaidDiagram from "./MermaidDiagram";

const LABELS = { diagram: "Diagram", source: "Show the source", error: "This diagram can't be drawn" };

const THREE_PLACES = `flowchart LR
  subgraph dev["Development"]
    d_web["web :5173"] --> d_api["api :8000"] --> d_db[("Postgres")]
  end
  subgraph ci["CI"]
    c_tests["tests (SQLite)"]
  end
  subgraph prod["Production"]
    p_cdn["CDN"] --> p_api["api"] --> p_db[("Postgres")]
  end`;

const SEQUENCE = `sequenceDiagram
  accTitle: Signing in
  Browser->>Server: POST /session
  Server-->>Browser: 201, a cookie
  Browser->>Server: GET /me
  Server-->>Browser: 200, the profile`;

const gallery: GalleryModule<PatternSectionId> = {
  section: "content",
  title: "MermaidDiagram",
  demos: [
    { name: "A flowchart: three places, one subgraph each", render: () => <MermaidDiagram source={THREE_PLACES} labels={LABELS} testId="gallery-mermaid" /> },
    { name: "Named by its accTitle (a sequence)", render: () => <MermaidDiagram source={SEQUENCE} labels={LABELS} testId="gallery-mermaid-titled" /> },
    { name: "A source that doesn't parse: the error and the source", render: () => <MermaidDiagram source={"flowchart LR\n  a -->"} labels={LABELS} testId="gallery-mermaid-error" /> },
    {
      name: "Hebrew words: the diagram stays left to right",
      render: () => (
        <MermaidDiagram
          source={"flowchart LR\n  a[\"טיוטה\"] --> b[\"בדיקה\"] --> c[\"פרסום\"]"}
          labels={{ diagram: "תרשים", source: "הצגת המקור", error: "אי אפשר לצייר את התרשים" }}
          testId="gallery-mermaid-he"
        />
      ),
    },
  ],
};

export default gallery;
