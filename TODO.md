# To do

## Milestones

- [x] M0: Foundation and architecture
- [x] M1: First 3D island (terrain, cottage, pond, stream, trees, orbit camera with limits, GLB pipeline)
- [x] M2: Object interaction
- [ ] M3: Simulation engine (growth, water, weather, seasons)
- [ ] M4: Creatures
- [ ] M5: Inventory and crafting
- [ ] M6: AI and world expansion
- [ ] M7: Optimization and release

## Known issues

- Two tabs open on the same island overwrite each other's saves. The last one to save wins.
- React Three Fiber uses `THREE.Clock`, which Three.js has deprecated. It logs one console warning until the library updates.
- Quarantined saves are kept but there is no screen to export them.
- Only the lantern is a GLB file. Every other object is built in code until an artist's model replaces it.
- Every island has the same arrangement. The seed changes its coastline, hills and planting, not where the cottage or pond stand.
- The lamps glow but do not light the ground. Only the cottage and the blossom tree cast real light at night.
- The pond does not mirror the island. Its reflections are sky colour and moving highlights.
- Discoveries are not saved. They are forgotten on reload, because saving them needs a new save version.
- Objects can only be selected with a pointer or by touch, not with the keyboard alone.
- Pebbles, grass, moss, vines and stepping stones cannot be selected.

## Not yet verified

- Firefox, Safari and real phones. Only Edge on Windows has been tested, plus a phone-sized window.
- Touch on a real device. Tapping is tested with simulated touch. Camera gestures are configured but untested.
- Automatic detail reduction on hardware that is actually slow. Only its stepping logic is unit tested.
