import { config } from 'dotenv';

export function shouldIsolateDatabase(): boolean {
  return (
    process.env.BOUTSTATS_ISOLATE_DATABASE === '1' ||
    process.env.NODE_ENV === 'test'
  );
}

export function loadEnvFiles(): void {
  if (shouldIsolateDatabase()) {
    return;
  }

  config({ path: '.env.local' });
  config({ path: '.env' });
}

loadEnvFiles();
