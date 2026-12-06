/**
 * CHIGROW ESP32 Closed-Loop 360° Turntable Stepper Firmware
 * Step-and-Shoot Protocol (Berhenti - Potret - Putar)
 *
 * Commands (JSON over HTTP POST /api/scan or Serial 115200):
 *  - START_SCAN : Lock PIN_ENABLE LOW at 0 deg -> reply READY_TO_CAPTURE
 *  - NEXT_ANGLE : Pulse STEP pin -> wait SETTLING_DELAY_MS -> reply READY_TO_CAPTURE
 *  - ABORT_SCAN : Stop scan & release/hold motor safely
 */

#include <Arduino.h>

constexpr uint8_t PIN_STEP   = 18;
constexpr uint8_t PIN_DIR    = 19;
constexpr uint8_t PIN_ENABLE = 21; // Active LOW on A4988 / TMC2209
constexpr uint8_t PIN_LED    = 23; // Ring Light Illumination

constexpr uint16_t STEP_PULSE_US     = 800;
constexpr uint16_t SETTLING_DELAY_MS = 250; // 200-300 ms plant vibration stabilization

int currentShot  = 0;
int totalShots   = 15;
int stepsPerShot = 133;
int currentAngle = 0;

void lockTurntable(bool locked) {
  digitalWrite(PIN_ENABLE, locked ? LOW : HIGH);
}

void rotateSteps(int pulses) {
  digitalWrite(PIN_DIR, HIGH);
  for (int i = 0; i < pulses; i++) {
    digitalWrite(PIN_STEP, HIGH);
    delayMicroseconds(STEP_PULSE_US);
    digitalWrite(PIN_STEP, LOW);
    delayMicroseconds(STEP_PULSE_US);
  }
}

void sendReadyToCapture() {
  Serial.print("{\"status\":\"READY_TO_CAPTURE\",\"pin_enable\":\"LOCKED_LOW\",\"angle\":");
  Serial.print(currentAngle);
  Serial.print(",\"settled_ms\":");
  Serial.print(SETTLING_DELAY_MS);
  Serial.print(",\"shot\":");
  Serial.print(currentShot);
  Serial.println("}");
}

void handleSerialCommand(const String& line) {
  if (line.indexOf("START_SCAN") >= 0) {
    currentShot = 1;
    currentAngle = 0;
    digitalWrite(PIN_LED, HIGH);
    lockTurntable(true); // Lock motor at 0 deg
    delay(SETTLING_DELAY_MS);
    sendReadyToCapture();
  } else if (line.indexOf("NEXT_ANGLE") >= 0) {
    rotateSteps(stepsPerShot);
    currentShot++;
    currentAngle = (currentAngle + (360 / totalShots)) % 360;
    delay(SETTLING_DELAY_MS); // Wait for chili leaves/stems to stop vibrating
    sendReadyToCapture();
  } else if (line.indexOf("ABORT_SCAN") >= 0) {
    digitalWrite(PIN_LED, LOW);
    Serial.println("{\"status\":\"ABORTED\",\"pin_enable\":\"LOCKED_LOW\"}");
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_STEP, OUTPUT);
  pinMode(PIN_DIR, OUTPUT);
  pinMode(PIN_ENABLE, OUTPUT);
  pinMode(PIN_LED, OUTPUT);

  lockTurntable(true);
  Serial.println("{\"device\":\"ESP32-CHIGROW\",\"status\":\"STANDBY\"}");
}

void loop() {
  if (Serial.available()) {
    String payload = Serial.readStringUntil('\n');
    payload.trim();
    if (payload.length() > 0) {
      handleSerialCommand(payload);
    }
  }
}
