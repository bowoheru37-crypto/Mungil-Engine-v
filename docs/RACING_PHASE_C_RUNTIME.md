# Racing Phase C — Fixed-Step Race Runtime

## Included
- Runtime initialization rejects invalid racing contracts.
- Route/checkpoint data is copied once so later caller mutation does not alter active race rules.
- The runtime owns the generated bounded track ribbon and initializes/resets the vehicle at its start pose.
- Fixed 60 Hz simulation accumulator with a five-step-per-frame cap.
- Excess frame time is dropped and measured; there is no unbounded catch-up backlog.
- Lap, checkpoint, elapsed-time, total-distance and normalized progress tracking.
- Reverse motion does not count as forward race progress.
- Reset mutates the existing vehicle state and runtime object.
- The existing `GameSimulation` facade exposes create, step and reset adapters; legacy simulation APIs remain intact.

## Not yet included
- UI/HUD, rendering, track geometry, collision barriers, checkpoint trigger volumes, rival AI, audio, save/replay, networking or multiplayer.
- Route distance currently advances from forward vehicle speed, not from projection onto the generated track spline; the vehicle does not yet follow road curvature or collide with road edges. The next stage must connect actual track geometry and checkpoint gates before treating route progress as production-ready.

## Validation
Run `npm run test:racing`, `npm run lint` and `npm run build`.
