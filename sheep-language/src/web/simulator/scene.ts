import * as Entities from "./entities.js";
import { Vector } from "./utils.js";

/** Matches MM_PER_DEGREE in compiler.ts: wheel travel (mm) per degree of rotation. */
export const MM_PER_DEGREE = 2.0;

/** Default speed (mm/s) matching shl_speed in compiler.ts. */
export const DEFAULT_SPEED = 100;

export interface Scene {
  size: Vector;
  entities: Entities.Entities[];
  robot: Entities.Robot;
  time: number;
  timestamps: Array<Entities.Timestamp>;
}

/** Plain JSON-serializable representation of a Scene (without circular robot.scene references). */
export interface SerializedScene {
  size: { x: number; y: number };
  entities: Array<{
    type: string;
    pos: { x: number; y: number };
    size: { x: number; y: number };
  }>;
  robot: {
    type: string;
    pos: { x: number; y: number };
    size: { x: number; y: number };
    rad: number;
    speed: number;
  };
  time: number;
  timestamps: Array<{
    time: number;
    pos: { x: number; y: number };
    size: { x: number; y: number };
    rad: number;
    speed: number;
  }>;
}

export function serializeScene(scene: Scene): SerializedScene {
  return {
    size: { x: scene.size.x, y: scene.size.y },
    entities: scene.entities.map((e) => ({
      type: e.type,
      pos: { x: e.pos.x, y: e.pos.y },
      size: { x: e.size.x, y: e.size.y },
    })),
    robot: {
      type: scene.robot.type,
      pos: { x: scene.robot.pos.x, y: scene.robot.pos.y },
      size: { x: scene.robot.size.x, y: scene.robot.size.y },
      rad: scene.robot.rad,
      speed: scene.robot.speed,
    },
    time: scene.time,
    timestamps: scene.timestamps.map((ts) => ({
      time: ts.time,
      pos: { x: ts.pos.x, y: ts.pos.y },
      size: { x: ts.size.x, y: ts.size.y },
      rad: ts.rad,
      speed: ts.speed,
    })),
  };
}

export class BaseScene implements Scene {
  size: Vector;
  entities: Entities.Entities[] = [];
  robot: Entities.Robot;
  time: number = 0;
  timestamps: Array<Entities.Timestamp> = [];

  constructor(size: Vector = new Vector(1000, 1000)) {
    this.size = size;
    this.robot = new Entities.Robot(
      this.size.scale(0.5),
      new Vector(25, 25),
      0,
      DEFAULT_SPEED,
      this,
    );
    this.entities.push(new Entities.Wall(Vector.null(), this.size.projX()));
    this.entities.push(new Entities.Wall(Vector.null(), this.size.projY()));
    this.entities.push(new Entities.Wall(this.size, this.size.projY()));
    this.entities.push(new Entities.Wall(this.size, this.size.projX()));
    this.timestamps.push(new Entities.Timestamp(0, this.robot));
  }

  /** Moves the robot forward (positive) or backward (negative) by `distance` mm. */
  move(distance: number): void {
    if (distance === 0) return;
    const durationMs = (Math.abs(distance) / this.robot.speed) * 1000;
    this.robot.move(distance);
    this.time += durationMs;
    this.timestamps.push(new Entities.Timestamp(this.time, this.robot));
  }

  /** Moves the robot right (positive) or left (negative) by `distance` mm. */
  side(distance: number): void {
    if (distance === 0) return;
    const durationMs = (Math.abs(distance) / this.robot.speed) * 1000;
    this.robot.side(distance);
    this.time += durationMs;
    this.timestamps.push(new Entities.Timestamp(this.time, this.robot));
  }

  /** Rotates the robot clockwise (positive) or counter-clockwise (negative) by `degrees`. */
  turn(degrees: number): void {
    if (degrees === 0) return;
    const durationMs =
      ((Math.abs(degrees) * MM_PER_DEGREE) / this.robot.speed) * 1000;
    this.robot.turn(degrees);
    this.time += durationMs;
    this.timestamps.push(new Entities.Timestamp(this.time, this.robot));
  }

  /** Sets the robot speed in mm/s. */
  setSpeed(speed: number): void {
    this.robot.speed = speed;
  }

  /** Returns the distance in mm to the closest obstacle in front of the robot. */
  getDistance(): number {
    return this.robot.getDistance();
  }

  /** Returns the current simulated elapsed time in ms. */
  getTimestamp(): number {
    return this.time;
  }
}

// You can add new Scenes here
