# Racing Phase D — Procedural Track Geometry

## Included
- Deterministic closed low-poly road ribbon generated from the validated route seed.
- Route perimeter normalized to the requested route length.
- Bounded centerline segment count (16–128), interleaved road-edge vertices and 16-bit triangle indices.
- Track bounds for culling and scene placement.
- Checkpoint gate geometry with lateral offsets and surface metadata.
- Surface bands derived from checkpoint distance; geometry is generated once, outside the frame loop.

## Limits
- This is a procedural top-down track mesh recipe, not a finished perspective renderer.
- No elevation, banking, terrain collision, rigid barriers, spline smoothing or texture UV/material atlas yet.
- Phase E adds bounded nearest-segment position projection and a soft road-edge response; this does not yet provide physical barrier collision.
- Track curve is a seeded closed loop; explicit route design constraints still need richer curve/waypoint data.

## Validation
Run `npm run test:racing`, `npm run lint` and `npm run build`.
