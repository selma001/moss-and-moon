# To do

## Milestones

- [x] M0: Foundation and architecture
- [x] M1: First 3D island (terrain, cottage, pond, stream, trees, orbit camera with limits, GLB pipeline)
- [x] M2: Object interaction
- [x] M3: Living world simulation (growth, water, weather, seasons)
- [x] M4: Creatures
- [x] M5: Inventory, gathering, crafting and placement
- [x] M6.1: Discovery journal and milestones
- [x] M6.2: Memory and friendship
- [x] M6.3: Conversations
- [x] M6.4: A second island
- [ ] M7: Optimization and release

## Known issues

- Two tabs open on the same island overwrite each other's saves. The last one to save wins.
- React Three Fiber uses `THREE.Clock`, which Three.js has deprecated. It logs one console warning until the library updates.
- Quarantined saves are kept but there is no screen to export them.
- An island lives only in the browser it was made in, and is lost with that browser's data. It cannot be exported or backed up yet.
- Only the lantern is a GLB file. Every other object is built in code until an artist's model replaces it.
- Every island has the same arrangement. The seed changes its coastline, hills and planting, not where the cottage or pond stand.
- The lamps glow but do not light the ground. Only the cottage and the blossom tree cast real light at night.
- The pond does not mirror the island. Its reflections are sky colour and moving highlights.
- Only the plants of the simulation grow, 14 at home and 6 on Moonrest. Trees, daisies, tulips and other scenery do not.
- Seasons change leaf colour, light and growth, but not the models. There is no snow, and the blossom tree keeps its blossom.
- Players cannot water plants yet, only watch the rain do it.
- With calm motion, falling raindrops are not drawn. The light and the wet ground still show the rain.
- Visits made before M6.2 are not remembered, except the first meeting if the journal has it.
- Creatures only talk about six things, unless the server helps. They do not start a conversation themselves.
- Conversations are not kept. A creature remembers visits and gifts, not what was said.
- What a creature was given does not appear on the island. It is kept in memory only.
- Creatures, plants and places that were looked at before M6.1 are not in the journal, because nobody wrote that down. Looking again adds them.
- The journal cannot be exported or printed, and pages take no notes from the player.
- All creatures of a family share one drawing. Their colours differ only on the island.
- The map in the journal is the same drawing for every island.
- Seeds are an ingredient only. They cannot be sown yet.
- Placed decorations cannot be moved directly. Put them in the satchel and place them again.
- Creatures walk around decorations but do not use them. Nobody sits on the bench yet.
- Large things such as the bench fit in fewer places, because trees, paths and passages stay free.
- Trees and rocks look the same after gathering. Only flowers, mushrooms and reeds show it.
- Objects can only be selected with a pointer or by touch, not with the keyboard alone.
- Pebbles, grass, moss, vines and stepping stones cannot be selected.

- Creatures walk through grass and flowers rather than around them. In tall grass their feet are hidden.
- Two creatures never stop in the same place, but may brush past each other on the bridge.
- Lumis fly low over the ground and follow the same routes as the others.
- Dewdrops play at the edge of the water. They do not swim.
- Apart from the Nimblings on Moonrest, nobody new moves in yet.
- On a phone held upright only the edge of Moonrest is in the opening view.
- The moonstones shine but do not light the ground around them.

## Not yet verified

- Free conversation with the real Claude API. It has only been tested with simulated answers, and the limits count per server process.
- Firefox, Safari and real phones. Only Edge on Windows has been tested, plus a phone-sized window.
- Touch on a real device. Tapping is tested with simulated touch. Camera gestures are configured but untested.
- Automatic detail reduction on hardware that is actually slow. Only its stepping logic is unit tested.
