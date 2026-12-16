#include <PinChangeInt.h>
#include <PinChangeIntConfig.h>
#include <EEPROM.h>
#define _NAMIKI_MOTOR	 //for Namiki 22CL-103501PG80:1
#include <fuzzy_table.h>
#include <PID_Beta6.h>
#include <MotorWheel.h>
#include <Omni4WD.h>

// ---- Robot dimensions (TODO: measure them on the robot) ----

#define WHEEL_DIAMETER_MM 35     // diameter of one wheel
#define TRACK_MM 200             // distance between the centers of the left and right wheels
#define WHEELBASE_MM 200         // distance between the centers of the front and rear wheels

#define WHEEL_CIRCUMFERENCE_MM ((unsigned int)(PI * WHEEL_DIAMETER_MM))
#define ROTATION_ARM_MM ((TRACK_MM + WHEELBASE_MM) / 2.0)
#define WHEEL_MM_PER_DEGREE (ROTATION_ARM_MM * PI / 180.0)

#define ROTATION_CALIBRATION 0.320

#define DISTANCE_CALIBRATION 0.5    // Forward / Backward
#define LATERAL_CALIBRATION 0.5      // Left / Right

irqISR(irq1, isr1);
MotorWheel wheel1(3, 2, 4, 5, &irq1, REDUCTION_RATIO, WHEEL_CIRCUMFERENCE_MM);

irqISR(irq2, isr2);
MotorWheel wheel2(11, 12, 14, 15, &irq2, REDUCTION_RATIO, WHEEL_CIRCUMFERENCE_MM);

irqISR(irq3, isr3);
MotorWheel wheel3(9, 8, 16, 17, &irq3, REDUCTION_RATIO, WHEEL_CIRCUMFERENCE_MM);

irqISR(irq4, isr4);
MotorWheel wheel4(10, 7, 18, 19, &irq4, REDUCTION_RATIO, WHEEL_CIRCUMFERENCE_MM);

Omni4WD Omni(&wheel1, &wheel2, &wheel3, &wheel4);

// ---- Runtime of the SheepLanguage programs ----

#define DIR_FORWARD  0
#define DIR_BACKWARD 1
#define DIR_LEFT     2
#define DIR_RIGHT    3

#define RAMP_MS 200          // acceleration / deceleration time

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
  float calibration = (dir == DIR_LEFT || dir == DIR_RIGHT) ? LATERAL_CALIBRATION : DISTANCE_CALIBRATION;
  long t = mm * calibration * 1000.0 / shl_speed - RAMP_MS;
  Omni.delayMS(t > 0 ? t : 0);
  Omni.setCarSlow2Stop(RAMP_MS);
}

void rotateRobot(float degrees) {
  if (degrees >= 0) Omni.setCarRotateRight();
  else Omni.setCarRotateLeft();
  Omni.setCarSpeedMMPS(shl_speed, RAMP_MS);
  float wheelSpeed = shl_speed * sqrt(2);
  long t = fabs(degrees) * WHEEL_MM_PER_DEGREE * ROTATION_CALIBRATION * 1000.0 / wheelSpeed - RAMP_MS;
  Omni.delayMS(t > 0 ? t : 0);
  Omni.setCarSlow2Stop(RAMP_MS);
}


void shl_main() {
  int count = 30;
  while ((count > 0)) {
    moveRobot(DIR_FORWARD, (count * 10));
    rotateRobot(90);
    count = (count - 5);
  }
}

void setup() {
  TCCR1B = TCCR1B & 0xf8 | 0x01; // Pin9,Pin10 PWM 31250Hz
  TCCR2B = TCCR2B & 0xf8 | 0x01; // Pin3,Pin11 PWM 31250Hz
  Omni.PIDEnable(0.31, 0.01, 0, 10);

  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);

  shl_main();
  Omni.setCarStop(); 
}

void loop() {
  Omni.PIDRegulate();
}
