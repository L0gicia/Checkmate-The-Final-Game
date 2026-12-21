# Repository guidance

- Keep revival work under `revival/`; preserve Unity legacy project files and assets.
- Browser revival is static and local. Solo Ante Run uses only a bundled, offline browser chess engine; Hotseat Practice and Scoring Lab remain separate practice modes. Do not add remote AI, multiplayer backend, hosted game services or paid services.
- Keep chess rules in the domain adapter and UI in the browser layer. Pin dependencies and include licenses.
- Treat legacy mechanics as evidence with confidence and defects recorded in `revival/docs/audit.md`; do not resolve ambiguities silently.
- Do not import legacy assets into browser code without clear rights.
