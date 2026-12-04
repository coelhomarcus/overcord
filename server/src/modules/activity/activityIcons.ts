import path from 'node:path';
import { config } from '../../config/env.js';

const ICON_ID = /^[0-9a-f]{64}$/;

function activityIconDir(): string {
  return path.join(config.UPLOAD_DIR, 'activity-icons');
}

export function isActivityIconId(value: unknown): value is string {
  return typeof value === 'string' && ICON_ID.test(value);
}

export function activityIconPath(id: string, dir = activityIconDir()): string {
  return path.join(dir, `${id}.webp`);
}
