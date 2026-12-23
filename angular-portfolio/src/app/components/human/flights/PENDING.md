# Flights: pending

## Real liveries still needed

These are painted by code (`lib/liveries.ts`) until a real livery texture is supplied. A real livery is a texture for the matching FlightGear model (see `assets/flights/models/README.md`). It goes in `assets/flights/liveries/` and is listed in `REAL` in `lib/aircraft-3d.ts`.

| Airline | Aircraft | Model file | Registration(s) |
|---|---|---|---|
| Vistara | A320, A320neo | a320 | VT-TQB, VT-TNU, VT-TQC |
| Vistara | 787-9 | b789 | VT-TSN, VT-TSP |
| Akasa Air | 737 MAX 8 | b738 | VT-YAI, VT-YAV |
| SpiceJet | Dash 8-400 | q400 | VT-SUJ |
| Jet Airways | A330-300 | a333 | — |
| Air India | A350-900 | a359 | VT-JRA |
| Air India | 787-8 | b788 | VT-ANY |
| Air India | 777-300ER | b773 | VT-ALP |
| Air India Express | 737 MAX 8 | b738 | VT-BWL |
| Lufthansa | A340-300 | a343 | D-AIGZ |
| Etihad | A320 | a320 | A6-EIU, A6-EJB |
| Etihad | 777-300ER | b773 | A6-ETH |
| AirAsia | A320, A320neo | a320 | 9M-AJH, 9M-RAL |
| Firefly | 737-800 | b738 | 9M-MLG |
| Batik Air Malaysia | 737-800 | b738 | 9M-LDT |
| Thai Lion Air | 737-800 | b738 | HS-LGJ, HS-LVP |
| Ryanair | A320 | a320 | 9H-IHL |

## Decisions

- **Old or new livery.** Photos show D-AIGZ (Lufthansa), VT-ANY and VT-ALP (Air India) in their older liveries. The page currently shows the newer ones, to match the tail pictures. A real texture of the old Lufthansa livery is available (FGMEMBERS/A340-313X, `DLH.png`).
- **Registrations.** On the real-livery textures, the registration painted on the aircraft is the texture's own, for example A6-ECF on Emirates.
- **Map credit.** The India boundary from DataMeet is CC BY 4.0 and needs an attribution somewhere, for example in the footer.
