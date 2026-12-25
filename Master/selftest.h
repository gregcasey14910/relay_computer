// selftest.h - Checks the emulated computer against a separate model of the instruction set.
// Only compiled with -DTARGET_CYD; runs only when every unit is emulated (env:cyd_full).
#ifndef SELFTEST_H
#define SELFTEST_H

bool selftest_run();          // true = every check passed; the program in memory is restored, then reset
const char* selftest_text();  // "EMU", "PASS" or "FAIL", for the status line
void serial_commands(bool waiting = false);   // waiting: during a wait for a remote board. Otherwise call every loop; type ? for the list

#endif
