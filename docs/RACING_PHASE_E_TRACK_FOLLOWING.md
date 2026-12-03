# Racing Phase E — Track Projection and Road-Boundary Response

## Included
- Bounded nearest-segment projection from world position to the generated centerline.
- Projection returns route distance, signed lateral offset, local tangent heading, surface and segment index.
- Projection scans the bounded 16–128 segment route without allocating temporary arrays or objects inside the scan.
- Race distance is derived from projected vehicle position, not throttle or speed alone.
- Reverse travel does not award forward route progress; route wrap increments the lap only when positive physical displacement crosses the start seam.
- A physical-displacement cap prevents teleports and projection discontinuities from granting implausible progress.
- Checkpoint progression follows projected route distance and resets at a completed lap.
- Soft road-edge response clamps the vehicle back inside the drivable ribbon, reduces speed and damps lateral velocity.
- Runtime exposes signed lateral offset and an off-track contact flag for future HUD and feedback.

## Validation
- Racing tests cover deterministic lap/checkpoint progression, reverse movement, progress from track position, off-track correction and reset behavior.
- Pull-request CI validates racing tests, TypeScript, and production build.

## Explicit limits
- Road-edge handling is a soft positional barrier, not a rigid-body barrier or crash model.
- The vehicle still requires player steering to follow the circuit; there is no autonomous path-following controller.
- Progress uses nearest polyline-segment projection, not a smoothed spline or arc-length lookup table.
- Checkpoints are currently distance-ordered route gates, not full swept-volume collision triggers.
- Perspective camera, 3D vehicle rendering, terrain, banking, suspension, AI rivals and race HUD remain separate follow-up work.

## Performance notes
- Centerline scan is bounded by 128 segments per fixed step.
- No temporary arrays are created by the projection scan.
- The fixed-step runtime remains capped at five 60 Hz steps per rendered frame.
