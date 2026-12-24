# Archive

Old programs, moved here on 2026-12-24. Nothing in the current computer uses them.
Those with a `platformio.ini` still build from here (checked 2026-12-24); Reg_AD, Reg_BC and simple_loopback never had one.
Paths to `common/` and `pre_upload.py` were adjusted.

| Folder | What it was | Replaced by |
|---|---|---|
| Reg_A, Reg_B, Reg_C, Reg_D | One register per ESP32 board | RC_Reg (relay board, two registers) and FPGA/minized_wifi_reg16 (A, D) |
| Reg_AD, Reg_BC | Two registers per board, never got a build setup | the same |
| RC_REG_ESP32C3 | Early register board test | rc_simple, RC_Diag |
| simple_loopback | Early radio test | - |
| RC_Test | Register board test | rc_simple, RC_Diag |
