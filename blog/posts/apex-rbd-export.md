# Abusing Houdini APEX: bone-driven RBD exports for games

The usual way to get an RBD sim out of Houdini and into Unreal or Unity is the SideFX Labs RBD export tool. It's great for simple cases. It gets in the way once you care about the skeleton itself: the hierarchy, the bone names, how the joints are oriented, how the skin weights are set up.

So I abuse APEX instead. It's Houdini's rigging system, and nothing stops you from using it to pin a bone to the centroid of every fragment. The sim turns into an ordinary skeletal mesh animation, and you decide how every part of it gets exported.

## Why bother with APEX

Standard exports tend to give you a flat hierarchy with arbitrary names, which is a pain to work with at runtime. If you build the skeleton yourself, you can nest fragments under a sensible parent, name joints by your own rules, and line up the joint axes with what the engine expects. Each fragment is also weighted 1:1 to its bone, so you don't get interpolation artifacts on the vertices.

## Building it

### 1. Get a transform for each piece

Run the sim and cache it. Each fractured piece needs a joint at its centroid, so pull the position and rotation in a **Point Wrangle**:

```c
// Get the transform representation of our packed fragments
matrix3 rot = primintrinsic(0, "transform", @primnum);
vector translation = primintrinsic(0, "pivot", @primnum);

// Store transform components for the APEX rigging network
3@joint_orient = rot;
v@joint_pos = translation;
s@joint_name = sprintf("joint_%s", s@name);
```

### 2. Generate the skeleton

Don't draw joints by hand. Feed those points into an APEX graph that creates a `root` joint, then adds one joint per point. The name comes from `@joint_name`, and the rest transform from `@joint_pos` and `@joint_orient`.

If the fracture changes, the skeleton rebuilds with it.

### 3. Weight everything to one bone

Rigid pieces shouldn't deform, so every vertex in a piece belongs to exactly one joint with a weight of `1.0`. Set that up in a wrangle that writes the capture attributes (`boneCapture` or `captgweights`):

```c
// Assign 100% weight to corresponding bone name
s[]@captgjoint = array(s@joint_name);
f[]@captgweight = array(1.0);
```

Now the vertices of fragment `A` follow joint `A` and nothing else.

### 4. Drive the joints with the sim

The skeleton exists and the mesh is bound to it, so all that's left is motion. APEX works on plain transforms, which is what the packed sim already gives you. Plug those straight into the joint animation channels.

### 5. Export the FBX

Export the skeletal mesh and the animation. Unreal sees one `SkeletalMesh` and one `AnimSequence`, with the names and hierarchy you gave them.

It's more setup than the Labs tool, so I wouldn't reach for it on a simple crate break. It pays off when someone downstream needs to find a specific bone.
