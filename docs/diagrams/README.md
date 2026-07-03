# UML Diagrams (PlantUML)

The `.puml` files are the source of truth (version-controlled). The `.png` renders
are generated and git-ignored — regenerate them anytime.

## What each diagram shows

| File | Type | Shows |
|---|---|---|
| `use-case.puml` | Use case | Actors (Citizen, Contractor, Analyst, Admin, System) and their use cases |
| `class.puml` | Class | The 9 domain entities + 6 enums + relationships (the data model) |
| `component.puml` | Component | Layered backend: routers → services → models → DB |
| `deployment.puml` | Deployment | The 3 Docker containers (db, backend, frontend) + volumes |
| `sequence-login.puml` | Sequence | JWT login flow |
| `sequence-awarding.puml` | Sequence | ⭐ Close tender → C2 screening → C1 ranking → create Contract |
| `sequence-risk-scoring.puml` | Sequence | ⭐ Recompute → gather context → fit Isolation Forest → fuse → persist |
| `activity-awarding.puml` | Activity | ⭐ The awarding algorithm (C1 + C2) step by step |
| `activity-risk-fusion.puml` | Activity | ⭐ The risk fusion (C3) with the dominance rule |

## Rendering to PNG

1. Download PlantUML (needs Java, which is already installed):
   `curl -L -o plantuml.jar https://github.com/plantuml/plantuml/releases/download/v1.2024.8/plantuml-1.2024.8.jar`
2. Render all diagrams:
   `java -jar plantuml.jar -tpng docs/diagrams/*.puml -o .`

(No Graphviz needed — PlantUML's built-in layout is used.)

Alternatively: open any `.puml` in VS Code with the **PlantUML** extension (Alt+D to preview),
or paste it into https://www.plantuml.com/plantuml.
