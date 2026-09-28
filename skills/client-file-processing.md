# Client File Processing Playbook

- Never upload file content without an explicit product decision and visible user consent.
- Validate MIME type, extension, and file size before expensive work.
- Process batches independently so one failure does not discard successful outputs.
- Release object URLs and large in-memory buffers when they are no longer needed.
- Show progress and actionable errors; do not silently skip files.
- Use browser downloads for output and avoid server dependencies in the MVP.
