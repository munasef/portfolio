# Baking Houdini sims into vertex colors for reveal shaders

Say you want blood filling an engraved channel, runes lighting up, or lava creeping through cracks. Simulating that at runtime is far too expensive for a game.

You can run the sim in Houdini instead and store one number per vertex: when the fluid got there. A small shader does the rest.

## The idea

There's no blendshape and no vertex animation texture. You export a static mesh.

Every vertex keeps its arrival time in a vertex color channel, red in this case. The shader compares it with a parameter called `RevealProgress` that runs from 0.0 to 1.0. Anything the fluid has already reached shows up.

## In Houdini

### 1. Grow the paths

**Find Shortest Path** does most of the work here. Scatter start and end points over the surface and let it trace routes along the mesh edges. Add some noise to the edge cost, otherwise the paths look too clean.

### 2. Turn the paths into something fluid

Raw curves look thin and artificial, so give them some volume:

1. Sweep the curves into geometry with **Polywire**.
2. Convert that to a volume with **VDB from Polygons**.
3. Run a **VDB Smooth** to melt the intersections together.
4. Go back to polygons with **Convert VDB**.

You end up with one clean mesh that looks like it flowed there.

### 3. Record the arrival time

In a Solver SOP, compare the static mesh with the fluid on the current frame. The first time a vertex falls inside the threshold, store the frame and leave it alone from then on:

```c
// Run inside a Solver Wrangle comparing static mesh (Input 0) to current fluid volume (Input 1)
float dist = xyzdist(1, @P);

// If within the collision threshold, record current normalized frame
if (dist < chf("threshold") && f@reveal_time == 0.0) {
    f@reveal_time = (float)@Frame / chf("total_frames");
}
```

When the sim is done, pack the result into `@Cd`:

```c
// Red: reveal time. Green: 1 if the fluid ever got here, 0 if not
float reached = f@reveal_time > 0.0 ? 1.0 : 0.0;
float t = reached > 0.0 ? f@reveal_time : 1.0;
@Cd = set(t, reached, 0.0);
```

Green matters because untouched vertices still have a reveal time of 0. Without it they would show up on the very first frame. Blue is still free if you need it for something else.

## In the engine

The shader is a few lines, and it works the same way in an Unreal material or Unity's Shader Graph:

```hlsl
// HLSL logic inside the pixel shader
float revealTime = Input.VertexColor.r;
float reached = step(0.5, Input.VertexColor.g);
float progress = RevealProgress; // Scalar parameter driven by Blueprint / script

// Basic cut-off mask
float mask = step(revealTime, progress) * reached;

// Optional: Create a glowing leading edge
float edgeWidth = 0.05;
float edgeMask = smoothstep(progress - edgeWidth, progress, revealTime) * mask;
float3 finalColor = lerp(BaseColor, FluidColor, mask) + (GlowColor * edgeMask * GlowIntensity);
```

## Why I like it

It's cheap. The mesh never deforms, and the shader only compares a couple of numbers.

It's also easy to direct. One parameter plays the effect forward, runs it backward, pauses it, or ties it to whatever the player is doing.

The limit is your vertex count. Values are interpolated between vertices, so a mid-poly mesh holds up well, but the edge can only be as detailed as the mesh underneath it.
