# Repository guidance

- Keep revival work under `revival/`; preserve Unity legacy project files and assets.
- Browser prototype is static, local, same-device two-player. Do not add network/backend, AI or paid services.
- Keep chess rules in the domain adapter and UI in the browser layer. Pin dependencies and include licenses.
- Treat legacy mechanics as evidence with confidence and defects recorded in `revival/docs/audit.md`; do not resolve ambiguities silently.
- Do not import legacy assets into browser code without clear rights.
