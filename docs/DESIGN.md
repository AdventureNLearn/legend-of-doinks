# Design notes (public)

## Tribute

Dedicated to **Doinks** and the **Grippy Stink**.  
Sign-off: **Do it Stink? | Do it Grip?**

## Headband (locked visual)

- Fabric torus `#f2f0ea`, roughness 0.92, metalness 0  
- Front panel + dark letter blocks  
- Red ties `#c42828`  
- **Zero emissive gold**

## Scales

| Role | Scale |
|------|-------|
| King | 0.65 |
| Mudling | 0.55 |
| NPC | 0.62 |
| Pilot head | 0.38–0.42 |
| Goddard | 0.55 |
| Plank | 0.5 |

## Field

`PLAY_CELLS=80`, `CELL=28`, `WORLD_SIZE=2240`, `SCALE=28` → 80×80 3D units

## Camera / vehicles

- Nose-forward drive (`forwardFromYaw`)  
- Chase / orbit cam (Q/E, right-drag)  
- Pilot mode: body hidden, head + headband only  
