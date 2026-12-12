# Architecture decisions

```mermaid
flowchart LR
  Native[Textarea] -->|50 ms or flush| State[Editor store]
  State -->|small drafts| Local[localStorage]
  State -->|large drafts| DB[IndexedDB]
  DB -->|committed pointer| Local
  State --> Work[Workers]
  Work --> Preview[Preview or diff window]
  Preview -->|apply| State
  Menu[Named snapshots] --> DB
```

## Keep native editing

The textarea owns input and selection. Programmatic edits increment a revision and enter bounded history. Undo checks the expected current value to avoid overwriting later typing. Small formats run synchronously. Larger selections, previews and browser comparisons use disposable workers. Stale results are discarded.

## Preserve existing drafts

Small drafts retain the existing synchronous read path. Large writes stage a fresh IndexedDB record before replacing the pointer. Failed writes leave the last completed version available. Manual snapshots provide a separate recovery path. Checking the previous serialized value detects stale tabs without introducing a shared editing protocol.

## Separate application files from user content

The offline worker caches a build-generated list of same-origin static files. A content hash names each version. Old caches retire after the old worker releases its clients. Documents never enter that cache. The extension reuses the analytics-disabled build and opens its own local tab with no host permissions.
