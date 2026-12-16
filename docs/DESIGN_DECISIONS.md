# Design decisions
## Tutorial layout
Keep all six towers and lessons. Chain attacks need several targets. Preserve match zoom. Center the lesson between the coaching prompt and controls. Choose home-base spacing at entry and keep coordinates stable during rotation so waves stay on course. Verify visibility after rotation and changing steps.

## Testing
Keep browser automation outside the deployed game. Compare seeded duels with observed play before adjusting balance. A high timeout count can hide a starting-position advantage.

## Title and gameplay readability
Use one responsive title layout with decorative motion independent of GameSim. Keep the patterned and plain Twist SVGs in assets/brand. The orbit scales with depth and splits trails at the lettering plane. Leave clearance for each silhouette as it passes the sides. Never change match geometry to fit the artwork.

Keep unit dots and glow. Distinguish the three tower types with dots, diagonal lines and a grid. Draw the Tape production timer in front of each spawning tower, hiding it on neutral or capped towers. Keep text level on offset guide panels. Show a solid handle only when content overflows.
