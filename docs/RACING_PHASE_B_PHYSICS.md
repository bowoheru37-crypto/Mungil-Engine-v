# Racing Phase B — Vehicle Dynamics Core

## Scope
A deterministic, allocation-free fixed-step vehicle dynamics primitive. This is not yet connected to the rendering loop or game simulation.

## Contract
- Exactly 1/60 second per call; callers must accumulate frame time and invoke fixed steps.
- Mutable state is updated in place; no per-step objects or arrays are allocated.
- Inputs and tuning values are clamped; non-finite inputs become safe zero values.
- Supports arcade, simulation and drift handling plus six surface grip profiles.
- World position and speed are bounded to prevent runaway state.

## Current limitations
- Top-down 2D motion model, not a full tire/ suspension/ drivetrain simulator.
- No collision response, track boundaries, AI, multiplayer or renderer binding.
- Vehicle class-specific tuning, suspension, tire temperature and damage remain later work.

## Validation
Run `npm run test:racing` and `npm run lint`.
