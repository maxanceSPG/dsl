#include <PinChangeInt.h>
#include <PinChangeIntConfig.h>
#include <EEPROM.h>
#define _NAMIKI_MOTOR	 //for Namiki 22CL-103501PG80:1
#include <fuzzy_table.h>
#include <PID_Beta6.h>
#include <MotorWheel.h>
#include <Omni4WD.h>

irqISR(irq1, isr1);
MotorWheel wheel1(3, 2, 4, 5, &irq1);

irqISR(irq2, isr2);
MotorWheel wheel2(11, 12, 14, 15, &irq2);

irqISR(irq3, isr3);
MotorWheel wheel3(9, 8, 16, 17, &irq3);

irqISR(irq4, isr4);
MotorWheel wheel4(10, 7, 18, 19, &irq4);

Omni4WD Omni(&wheel1, &wheel2, &wheel3, &wheel4);

// ---- Runtime of the SheepLanguage programs ----

#define DIR_FORWARD  0
#define DIR_BACKWARD 1
#define DIR_LEFT     2
#define DIR_RIGHT    3

#define RAMP_MS 200          // acceleration / deceleration time
#define MM_PER_DEGREE 2.0    // TODO: calibrate on the robot (wheel travel for 1 degree of rotation)

// TODO: check the pins of the ultrasonic sensor with your teacher
#define TRIG_PIN 13
#define ECHO_PIN 6

float shl_speed = 100;       // mm/s, changed by setSpeed

void moveRobot(int dir, float mm) {
  if (mm < 0) {               // a negative distance goes the other way
    mm = -mm;
    if (dir == DIR_FORWARD) dir = DIR_BACKWARD;
    else if (dir == DIR_BACKWARD) dir = DIR_FORWARD;
    else if (dir == DIR_LEFT) dir = DIR_RIGHT;
    else dir = DIR_LEFT;
  }
  switch (dir) {
    case DIR_FORWARD:  Omni.setCarAdvance(); break;
    case DIR_BACKWARD: Omni.setCarBackoff(); break;
    case DIR_LEFT:     Omni.setCarLeft(); break;
    case DIR_RIGHT:    Omni.setCarRight(); break;
  }
  Omni.setCarSpeedMMPS(shl_speed, RAMP_MS);
  Omni.delayMS(mm * 1000.0 / shl_speed);
  Omni.setCarSlow2Stop(RAMP_MS);
}

void rotateRobot(float degrees) {
  if (degrees >= 0) Omni.setCarRotateRight();
  else Omni.setCarRotateLeft();
  Omni.setCarSpeedMMPS(shl_speed, RAMP_MS);
  Omni.delayMS(fabs(degrees) * MM_PER_DEGREE * 1000.0 / shl_speed);
  Omni.setCarSlow2Stop(RAMP_MS);
}

// Distance to the nearest obstacle, in mm
float getDistance() {
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);
  unsigned long duration = pulseIn(ECHO_PIN, HIGH, 30000);
  return duration * 0.343 / 2;
}

void shl_main() {
  shl_speed = 200;
  float time = millis();
  if ((time && 60000)) {
    float test = 3;
    float dist = (test + getDistance());
    moveRobot(DIR_FORWARD, ((dist - 25) * 10));
    rotateRobot(90);
    time = millis();
  }
  square(30);
}

void square(int side) {
  int count = 0;
  while ((count < 4)) {
    moveRobot(DIR_FORWARD, (side * 10));
    rotateRobot((-90));
    count = (count + 1);
  }
}

bool isClose(float limit) {
  float d = getDistance();
  bool close = ((d <= limit) && (!(d == 0)));
  if ((close || ((-d) > ((2 * 3) + 1)))) {
    moveRobot(DIR_BACKWARD, (10 * 10));
    moveRobot(DIR_LEFT, true);
  } else if ((d > 100)) {
    moveRobot(DIR_RIGHT, (2.5 * 10));
  } else if ((d > 50)) {
    rotateRobot(45);
  } else {
    moveRobot(DIR_FORWARD, (1 * 10));
  }
  int wait = 2;
  return close;
}

void setup() {
  TCCR1B = TCCR1B & 0xf8 | 0x01; // Pin9,Pin10 PWM 31250Hz
  TCCR2B = TCCR2B & 0xf8 | 0x01; // Pin3,Pin11 PWM 31250Hz
  Omni.PIDEnable(0.31, 0.01, 0, 10);

  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);
}

void loop() {
  shl_main();
}
