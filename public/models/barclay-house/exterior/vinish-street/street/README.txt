Street Props: free GLB models by vinish.dev
============================================================

Page: https://vinish.dev/free-3d-models/street-props/
Licence: CC BY 4.0 (see LICENSE.txt). Credit lines: CREDITS.txt.

What is inside
--------------
- 20 GLB files (binary glTF 2.0), one model each, plus a preview image of each in previews/.
- Sizes are in metres (width x depth x height below). +Y is up, the front faces +Z, the origin is on the ground.
- The textures (colour and normal maps) are packed inside each GLB.
- Moving parts are separate nodes with their pivots at the joints or hinges. Their names are listed below.

Models
------
bus-stop.glb  Bus Stop (Street furniture): 2,021 triangles, 207 KB, 3.76 x 1.95 x 2.62 m
  A 3.2 m glass bus shelter with a slatted bench, a timetable case and a round bus sign, on a concrete pad.

wheelie-bin.glb  Wheelie Bin (Bin): 836 triangles, 24 KB, 0.71 x 0.91 x 1.01 m
  A green 240-litre wheelie bin. The Lid node opens on its back hinge (dark underneath) and the two wheels are nodes.
  Nodes: Wheelie_Bin, Lid, Wheel_L, Wheel_R

dumpster.glb  Dumpster (Bin): 1,064 triangles, 37 KB, 2.20 x 1.28 x 1.21 m
  A 2 m steel dumpster on casters with two plastic lids (Lid_L and Lid_R nodes) that open on the back hinge.
  Nodes: Dumpster, Lid_L, Lid_R

litter-bin.glb  Litter Bin (Bin): 3,716 triangles, 106 KB, 0.60 x 0.60 x 1.01 m
  A round slatted street litter bin with a galvanised liner and a domed top.

parking-meter.glb  Parking Meter (Street furniture): 635 triangles, 55 KB, 0.28 x 0.28 x 1.54 m
  A pay-and-display parking meter with a lit screen, keypad, coin slot and ticket slot.

stop-sign.glb  Stop Sign (Road sign): 317 triangles, 29 KB, 0.74 x 0.10 x 2.82 m
  A red octagonal stop sign on a 2.75 m galvanised pole.

yield-sign.glb  Yield Sign (Road sign): 250 triangles, 24 KB, 0.90 x 0.10 x 2.76 m
  A give-way (yield) triangle with a red border on a 2.75 m pole.

speed-limit-sign.glb  Speed Limit Sign (Road sign): 830 triangles, 47 KB, 0.60 x 0.10 x 2.76 m
  A round 50 speed limit sign with a red ring on a 2.75 m pole.

street-name-sign.glb  Street Name Sign (Road sign): 850 triangles, 50 KB, 0.80 x 0.80 x 3.19 m
  A black corner post with two crossed green name blades, Main Street and Oak Avenue.

road-works-sign.glb  Road Works Sign (Road sign): 382 triangles, 31 KB, 0.96 x 0.66 x 1.32 m
  A folding A-frame warning sign with a red triangle and exclamation mark, on rubber feet.

road-barrier.glb  Road Barrier (Barrier): 676 triangles, 47 KB, 1.54 x 0.76 x 1.29 m
  A 1.5 m sawhorse road barrier with red and white striped boards and an amber warning lamp.

street-bollard.glb  Street Bollard (Barrier): 648 triangles, 51 KB, 0.36 x 0.36 x 1.00 m
  A 1 m steel street bollard with two reflective bands. Line several up to close a road.

bike-rack.glb  Bike Rack (Street furniture): 2,736 triangles, 54 KB, 1.60 x 0.70 x 0.87 m
  Three galvanised hoop stands for six bikes, bolted to the pavement.

bicycle.glb  Bicycle (Bicycle): 10,836 triangles, 245 KB, 0.65 x 1.88 x 1.22 m
  A step-through city bike with mudguards, a rear rack, a wire basket and lamps. The Fork steers round its own Y axis (the head tube) and carries Wheel_F; Wheel_R, the Crank and both pedals are nodes.
  Nodes: Bicycle, Fork, Wheel_F, Wheel_R, Crank, Pedal_L, Pedal_R

kick-scooter.glb  Kick Scooter (E-scooter): 2,160 triangles, 52 KB, 0.55 x 1.24 x 1.19 m
  An electric kick scooter with a display and headlamp. The Stem steers round its own Y axis with Wheel_F; Wheel_R is a node.
  Nodes: Kick_Scooter, Stem, Wheel_F, Wheel_R

vending-machine.glb  Vending Machine (Machine): 1,622 triangles, 91 KB, 0.90 x 0.80 x 1.85 m
  A 1.85 m drinks vending machine with a lit display of unbranded cans, keypad, screen, coin slot and pickup flap.

food-cart.glb  Food Cart (Street vendor): 2,420 triangles, 74 KB, 2.40 x 2.42 x 2.35 m
  A stainless street food cart with a grill, two spoked wheels, a push handle and a red and white striped umbrella.

utility-pole.glb  Utility Pole (Street prop): 1,296 triangles, 116 KB, 2.20 x 0.83 x 10.00 m
  A 10 m wooden power pole with a crossarm, glass insulators, a pole-top transformer and climbing steps.

billboard.glb  Billboard (Street prop): 1,078 triangles, 93 KB, 6.20 x 1.90 x 7.32 m
  A 6 x 3 m billboard on two steel legs with a catwalk and three lamps. The poster is a plain landscape you can swap for your own image.

manhole-cover.glb  Manhole Cover (Street prop): 640 triangles, 88 KB, 0.82 x 0.82 x 0.02 m
  A 66 cm cast-iron manhole cover with a raised grid, set in a concrete ring flush with the road.


How to use
----------
three.js: GLTFLoader. Unity: the glTFast package (com.unity.cloud.gltfast). Godot 4: drop the .glb in the
FileSystem dock. Blender: File > Import > glTF 2.0, and export to FBX, OBJ or STL from there if you need to.

More free models: https://vinish.dev/free-3d-models/
