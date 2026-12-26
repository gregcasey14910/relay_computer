// Master.ino - Main Entry Point
// ESP32 Relay Computer Emulator - Master Module (Refactored)
// Clean multi-file structure for maintainability


#include <Wire.h>
#include <Adafruit_GFX.h>
#ifndef TARGET_CYD
#include <Adafruit_SSD1306.h>
#endif
#include <Adafruit_MCP23X17.h>
#include <esp_now.h>
#include <WiFi.h>
#include <esp_wifi.h>

// Project headers
#include "definitions.h"
#include "../common/mac_globals.cpp" 
#include "registers.h"
#include "control.h"
#include "display.h"
#include "sequencer.h"
#ifdef TARGET_CYD
#include "cyd_panel.h"
#include "cyd_remote.h"
#include "cyd_timetemp.h"
#include "selftest.h"
#include "pc_link.h"
#endif

// =====================================================================================================
// SETUP
// =====================================================================================================
void setup() {
#ifdef TARGET_CYD
  Serial.setRxBufferSize(1024);
  Serial.setTxBufferSize(1200);            // the picture for the PC waits here, not the computer
#endif
  Serial.begin(115200);
  delay(3000);  // Wait for USB serial monitor to connect
  Serial.println("=== MASTER BOOTING ===");

#ifdef TARGET_CYD
  emulate_type |= RELAY_UNITS;             // emulated here until the card answers (cyd_remote.cpp)
  // CYD: no OLED. With everything emulated nothing is on the air: the radio stays off
  if (!ALL_EMULATED) initESPNow();
  pinMode(21, OUTPUT);
  digitalWrite(21, HIGH);                  // TFT backlight on
  panel_init();                            // buttons + LEDs (MCP23017 0x20 on CN1), RGB LED
  tftSPI.begin(14, 12, 13, 15);
  display.begin();
  display.setRotation(2);   // 180 degrees, USB cable at top (same as CYD_MONITOR)
  display.fillScreen(ILI9341_BLACK);
  if (ALL_EMULATED) {
    Serial.printf("CYD: FULL emulation; cards in their slots: 0x%04X\n", SLOTS_POPULATED);
    Serial.println("Type ? for the serial commands");
  } else {
    Serial.printf("CYD: working with remote boards (emulate_type=0x%04X)\n", emulate_type);
    display.setTextSize(2);
    display.setTextColor(ILI9341_YELLOW, ILI9341_BLACK);
    display.setCursor(4, 140);
    display.print("Finding FPGA A/D");
    fpga_link();
  }
  display.fillScreen(ILI9341_BLACK);
  Serial.println("Display initialized");
#else

  Wire.begin(0, 1);  // SDA = GPIO0, SCL = GPIO1
  delay(100);

  // Initialize ESP-NOW
  initESPNow();

  // Pin configuration
  pinMode(8, OUTPUT);
  pinMode(6, OUTPUT);
  pinMode(21, INPUT);
  pinMode(sel_pc_pin, OUTPUT);
  pinMode(ld_instr_pin, OUTPUT);
  pinMode(clock_pin, OUTPUT);

  digitalWrite(sel_pc_pin, LOW);
  digitalWrite(clock_pin, LOW);

  Wire.begin(0, 1);
  delay(100);
  
  // Initialize MCP23017 at address 0x21
  if (!mcp.begin_I2C(0x21)) {
    Serial.println("MCP23017 @ 0x21 not found! (continuing)");
  }
  for (int i = 0; i <= 15; i++) {
    mcp.pinMode(i, OUTPUT);
  }

  // Initialize MCP23017 at address 0x20
  if (!mcp0.begin_I2C(0x20)) {
    Serial.println("MCP23017 @ 0x20 not found! (continuing)");
  }
  for (int i = 0; i <= 15; i++) {
    mcp0.pinMode(i, OUTPUT);
  }

  // Initialize OLED display
  Serial.println(F("Starting..."));
  if(!display.begin(SSD1306_SWITCHCAPVCC, 0x3C)) {
    Serial.println(F("SSD1306 allocation failed"));
    for(;;);
  }
  display.clearDisplay();
  display.setTextSize(1);      
  display.setFont();
  display.setTextColor(SSD1306_WHITE);
  display.setCursor(0, 0);
  display.println("Starting...");
  display.display();
  delay(10);
  Serial.println("Display initialized");
#endif
}

// =====================================================================================================
// ONE CLOCK STATE: all selects (phase 0), then all loads (phase 1)
// =====================================================================================================
void HOT run_state() {
  clock_gen();
  sequencer();

  for (int phase = 0; phase < 2; phase++) {
    incr_inc(phase);
    ctrl_pc_ir(phase);
    MEMORY(phase);
    for (int type = 1; type <= 5; type++) reg_INST(phase, type);   // AD, BC, M, XY, J
    alu(phase);                                                    // Type 9 ALU
  }
}

// =====================================================================================================
// LOOP
// =====================================================================================================
void HOT loop() {
#ifdef TARGET_CYD
  // At MAX speed a clock state takes 50 us: the buttons, the PC and the card are looked after once a millisecond
  static unsigned long serviced = 0;
  if (!panel_running() || panel_speed() != 4 || millis() != serviced) {
    serviced = millis();
    if (!ALL_EMULATED && !tt_active()) remote_service();   // channel beacon + stats, also while halted
    serial_commands();
    pc_link_service();
    if (!panel_tick()) { serviced = 0; return; }   // halted, or waiting for the next slow clock
  }
#else
  if (HALT) { delay(50); return; }   // HALT instruction: stopped until reset
#endif

  run_state();

  // delay(100);
  show_screen();

#ifdef TARGET_CYD
  // One trace line per instruction, at the start of the next fetch
  pc_link_after_state();
  if (state == 0 && !pc_link_live()) {
    int idx = decode_opcode_index(varValues[INST] & 0xFF);
    Serial.printf("PC=%04X INST=%02X %-5s A=%02X B=%02X C=%02X D=%02X M=%04X XY=%04X J=%04X F=%X\n",
                  varValues[PC_R], varValues[INST] & 0xFF, idx >= 0 ? inst_mnemonic[idx] : "?",
                  varValues[A_Rg] & 0xFF, varValues[B_Rg] & 0xFF, varValues[C_Rg] & 0xFF,
                  varValues[D_Rg] & 0xFF, varValues[M_Rg], varValues[XY_R], varValues[J_Rg],
                  varValues[Flgs]);
  }
  panel_after_state();
#endif

  // TEST: Stop when INCR reaches 0x02
  // if (varValues[INCR] == 0x02) {
  //   Serial.println("*** INCR=0x02 REACHED - HALTING ***");
  //   while(1) {
  //     delay(1000);  // Infinite loop - halt execution
  //   }
  // }

}
