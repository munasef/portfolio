# Cleaning up pyro fields with VEX before they hit the solver

Big pyro sims eat memory, and the iteration times get painful quickly. One cheap way to claw some of that back is to clean up the fields with a bit of VEX before the solver sees them.

## Where the time goes

A dense solve works through the whole voxel grid, including the parts where the density has faded out or the velocity is close to nothing. There are three things you can do about that:

1. Zero out voxels below a density threshold.
2. Damp the velocity where it isn't adding anything to the look.
3. Resize the container so it fits tightly around what's left.

## The wrangle

The first two fit in one **Volume Wrangle** placed before the solver:

```c
// Threshold for pruning
float thresh = chf("density_threshold");
float damping = chf("velocity_damping");

// Read current density
float d = @density;

if (d < thresh) {
    @density = 0.0;
    @vel = set(0.0, 0.0, 0.0);
} else {
    // Apply speed damping in slower regions
    float speed = length(@vel);
    if (speed < chf("speed_threshold")) {
        @vel *= damping;
    }
}
```

Put it inside the sim loop so it runs every step. Zeroing voxels doesn't save much by itself. The gain comes from the third step: once the stray density is gone, the container can shrink around what's left, and a sparse solve can skip the empty regions.

Start with a low density threshold and bring it up slowly. Too high and it eats the wispy edges of the smoke.
