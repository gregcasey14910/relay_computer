#include <Wire.h>
#include <Adafruit_MCP23X17.h>
#include <Adafruit_SSD1306.h>
#include <Adafruit_GFX.h>

#define SCREEN_WIDTH 128
#define SCREEN_HEIGHT 64
#define OLED_ADDR    0x3C

Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, -1);

const byte U2_ADDR = 0x20;
const byte U3_ADDR = 0x21;
const byte U7_ADDR = 0x22;
const byte U4_ADDR = 0x23;

Adafruit_MCP23X17 mcp_U2;
Adafruit_MCP23X17 mcp_U3;
Adafruit_MCP23X17 mcp_U7;
Adafruit_MCP23X17 mcp_U4;

#define D0   8   // U2 GPB0
#define A0   8   // U3 GPB0
#define ENHL 13  // U7 GPB5
#define ENL   9  // U7 GPB1
#define ENH  11  // U7 GPB3

void pulse(Adafruit_MCP23X17 &mcp, uint8_t pin, int count) {
  for (int i = 0; i < count; i++) {
    mcp.digitalWrite(pin, HIGH);
    delay(20);
    mcp.digitalWrite(pin, LOW);
    delay(20);
  }
}

// D0 pulse with a U7 strobe signal high in the middle two quarters
void pulseD0(int count, uint8_t strobe) {
  for (int i = 0; i < count; i++) {
    mcp_U2.digitalWrite(D0, HIGH);
    delay(4);                          // Q1: strobe low
    mcp_U7.digitalWrite(strobe, HIGH); // Q2 start
    delay(12);                         // Q2 + Q3
    mcp_U7.digitalWrite(strobe, LOW);  // Q4 start
    delay(4);                          // Q4: strobe low
    mcp_U2.digitalWrite(D0, LOW);
    delay(20);
  }
}

// A0 pulse with ENHL high in the middle two quarters
void pulseA0(int count) {
  for (int i = 0; i < count; i++) {
    mcp_U3.digitalWrite(A0, HIGH);
    delay(4);                         // Q1: ENHL low
    mcp_U7.digitalWrite(ENHL, HIGH);  // Q2 start
    delay(12);                        // Q2 + Q3
    mcp_U7.digitalWrite(ENHL, LOW);   // Q4 start
    delay(4);                         // Q4: ENHL low
    mcp_U3.digitalWrite(A0, LOW);
    delay(20);
  }
}

void setup() {
  Serial.begin(115200);
  delay(500);

  Wire.begin(0, 1);
  Wire.setClock(50000);
  Wire.setTimeOut(5000);

  display.begin(SSD1306_SWITCHCAPVCC, OLED_ADDR);
  display.clearDisplay();
  display.setTextColor(SSD1306_WHITE);
  display.setTextSize(1);
  display.setCursor(0, 0);
  display.println("RC_Test ready");
  display.display();

  Serial.println("\n=== RC_Test ===");

  if (!mcp_U2.begin_I2C(U2_ADDR)) {
    Serial.println("U2 not found!");
    display.println("U2 not found!");
    display.display();
    return;
  }
  if (!mcp_U3.begin_I2C(U3_ADDR)) {
    Serial.println("U3 not found!");
    display.println("U3 not found!");
    display.display();
    return;
  }
  if (!mcp_U7.begin_I2C(U7_ADDR)) {
    Serial.println("U7 not found!");
    display.println("U7 not found!");
    display.display();
    return;
  }

  mcp_U2.pinMode(D0,   OUTPUT);  mcp_U2.digitalWrite(D0,   LOW);
  mcp_U3.pinMode(A0,   OUTPUT);  mcp_U3.digitalWrite(A0,   LOW);
  mcp_U7.pinMode(ENHL, OUTPUT);  mcp_U7.digitalWrite(ENHL, LOW);
  mcp_U7.pinMode(ENL,  OUTPUT);  mcp_U7.digitalWrite(ENL,  LOW);
  mcp_U7.pinMode(ENH,  OUTPUT);  mcp_U7.digitalWrite(ENH,  LOW);

  // 1000 total pulses: 5xD0 then 5xA0, repeated 100 times
  Serial.println("Running 30 pulses...");
  display.println("Running...");
  display.display();

  Serial.println(">> D0 set 1 (ENL)");
  pulseD0(5, ENL);
  Serial.println(">> A0 set 1 (ENHL)");
  pulseA0(5);
  Serial.println(">> D0 set 2 (ENH)");
  pulseD0(5, ENH);
  Serial.println(">> A0 set 2 (ENHL)");
  pulseA0(5);
  Serial.println(">> D0 set 3 (ENL)");
  pulseD0(5, ENL);
  Serial.println(">> A0 set 3 (ENHL)");
  pulseA0(5);

  mcp_U2.digitalWrite(D0,   LOW);
  mcp_U3.digitalWrite(A0,   LOW);
  mcp_U7.digitalWrite(ENHL, LOW);
  mcp_U7.digitalWrite(ENL,  LOW);
  mcp_U7.digitalWrite(ENH,  LOW);

  Serial.println("Done.");
  display.println("Done.");
  display.display();
}

void loop() {
  // nothing
}
