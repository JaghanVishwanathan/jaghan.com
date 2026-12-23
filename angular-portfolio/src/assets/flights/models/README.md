# Aircraft models and liveries

## Models (`*.glb`)

The 3D aircraft come from Flightradar24's [fr24-3d-models](https://github.com/Flightradar24/fr24-3d-models).
Those are in turn made from the [FlightGear](https://www.flightgear.org/) aircraft in the [FGMEMBERS](https://github.com/FGMEMBERS) repositories.
They are licensed under the **GNU General Public License v2**: see `LICENSE` in this folder.

| File | Aircraft | FlightGear source |
|---|---|---|
| a320.glb | Airbus A320 | FGMEMBERS/A320-family |
| a321.glb | Airbus A321 | FGMEMBERS/A320-family |
| a333.glb | Airbus A330-300 | FGMEMBERS/A330-300 |
| a343.glb | Airbus A340-300 | FGMEMBERS/A340-313X |
| a359.glb | Airbus A350-900 | FGMEMBERS/A350XWB |
| b738.glb | Boeing 737-800 | FGMEMBERS/737-800 |
| b773.glb | Boeing 777-300 | FGMEMBERS/777 |
| b788.glb | Boeing 787-8 | FGMEMBERS/787-8 |
| b789.glb | Boeing 787-9 | FGMEMBERS/787-9 |
| q400.glb | Bombardier Dash 8 Q400 | FGMEMBERS/Q400 |

**Changes made:**
- Converted from glTF 1.0 to glTF 2.0 with `gltf-pipeline`.
- Draco mesh compression added to every model except a343.glb.

The geometry and textures are otherwise unchanged. At runtime the page paints the liveries over the models' own white textures.

## Liveries (`../liveries/*.webp`)

These real airline liveries were painted for the same FlightGear models by the FlightGear community. They are taken from the same GPLv2 repositories and re-encoded as WebP:

| File | Livery | Source |
|---|---|---|
| indigo-a320.webp | IndiGo | FGMEMBERS/A320-family, Models/Liveries/A320-IGO.png |
| ryanair-b738.webp | Ryanair | FGMEMBERS/737-800, Models/Liveries-800/RYR-800.png |
| emirates-b773.webp | Emirates | FGMEMBERS/777, Models/Liveries-300/UAE.png |
| etihad-b789.webp | Etihad | FGMEMBERS/787-9, Models/Liveries/ETD.png |

## Draco decoder (`../draco/`)

Copied from three.js (`examples/jsm/libs/draco/gltf`), under the Apache License 2.0.
