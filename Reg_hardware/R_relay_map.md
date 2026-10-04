# R[F:0] to relay pin 4 / pin 8

Source: `Netlist_PCB_2026-10-01.txt` (EasyEDA Protel netlist). All relays HK19F-DC5V-SHG.

| R bit | Relay | Pin 4 net | Pin 8 net | Also on pin 4 net |
|-------|-------|-----------|-----------|-------------------|
| R0 | K18 | R0 | HOLDH | J4-6, MK5-4, K18-1, RD10-1, MK9-4 |
| R1 | K17 | R1 | HOLDH | MK5-13, K17-1, RD9-1, MK9-13 |
| R2 | K19 | R2 | HOLDH | MK6-4, K19-1, RD11-1, MK10-4 |
| R3 | K20 | R3 | HOLDH | MK6-13, K20-1, RD12-1, MK10-13 |
| R4 | K22 | R4 | HOLDH | MK7-4, K22-1, RD14-1, MK11-4 |
| R5 | K21 | R5 | HOLDH | MK7-13, K21-1, RD13-1, MK11-13 |
| R6 | K23 | R6 | HOLDH | MK8-4, K23-1, RD15-1, MK12-4 |
| R7 | K24 | R7 | HOLDH | MK8-13, K24-1, RD16-1, MK12-13 |
| R8 | K8 | R8 | HOLDH | K8-1, RD2-1, MK2-4, MK13-4 |
| R9 | K25 | R9 | HOLDH | K25-1, RD1-1, MK2-13, MK13-13 |
| RA | K9 | RA | HOLDH | K9-1, RD3-1, MK1-4, MK14-4 |
| RB | K12 | RB | $K12_8 (unconnected) | K12-1, RD4-1, MK1-13, MK14-13 |
| RC | K14 | RC | HOLDH | K14-1, RD6-1, MK3-4, MK15-4 |
| RD | K13 | RD | HOLDH | K13-1, RD5-1, MK3-13, MK15-13 |
| RE | K15 | RE | HOLDH | K15-1, RD7-1, MK4-4, MK16-4 |
| RF | K16 | RF | HOLDH | K16-1, RD8-1, MK4-13, MK16-13 |

## Notes

- Only R0 reaches a connector (J4-6); R1..RF go to no connector.
- HOLDH = J4-5, CK4-11, and pin 8 of K8, K9, K13..K25 (15 relays).
- **K12 (RB) pin 8 is unconnected** (net `$K12_8`, single member), so RB is missing from HOLDH.
- No HOLDL net exists. HOLDHL = CK2-11, CK4-13 only.
