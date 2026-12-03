# MUNGIL Racing — Phase A Contract

This change adds a standalone, typed racing contract to the existing V7 web engine. It is additive: it does not replace the current RPG simulation, editor constructors, save format, or renderer.

## Included
- Typed vehicle class, handling profile, event, camera, controls, route biome and surface contracts.
- Seeded bounded route recipe with deterministic replay and variation of unspecified checkpoint offsets.
- Optional integration into `GeneratedGameBlueprintSpec` for racing prompts only; non-racing blueprint shape and legacy save format remain unchanged.
- Prompt extraction for English and Indonesian vehicle, handling, event, camera, controls, biome, distance, lap and rival constraints.
- Online/multiplayer wording is recorded as a request only; no network session is created or advertised.
- Strict runtime validation for schema version, finite numeric ranges, unique checkpoint IDs, increasing checkpoint distances, route bounds, prompt size and AI count.
- Explicit overrides take precedence over seeded defaults.
- No online service, 3D renderer, vehicle dynamics, generated asset or paid provider is implied by this contract.

## Validation

Run the focused suites from the repository root:

```bash
npm run test:racing
```

## Next gates
1. Connect racing-specific prompt extraction to the existing blueprint pipeline without changing legacy prompt behavior.
2. Add deterministic route/checkpoint adapter tests against RUN48 world recipes.
3. Implement a separate fixed-step vehicle dynamics module and unit tests.
4. Build one local playable circuit slice with touch and keyboard input.
5. Keep perspective rendering marked unsupported until an actual renderer adapter and browser/device evidence exist.
