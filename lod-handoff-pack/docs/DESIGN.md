# Camera + vehicle basis

- `forwardFromYaw(yaw)` → mesh +Z / game +Y at yaw 0
- Vehicles spawn yaw=PI (facing map north / shrine)
- Chase: cam at heading+PI+camOrbit; look slightly ahead of nose
- A = left turn, D = right (flips in reverse gear)
- camOrbit / camPitch / camManual / camDragging on GameState
