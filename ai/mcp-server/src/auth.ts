import { signInOwner } from '@beautysell/ai-core'

/**
 * Signs in as the test shop owner from AI_OWNER_EMAIL / AI_OWNER_PASSWORD
 * (see .envrc.example). To test owner B, change the env vars and restart.
 */
export function signInFromEnv() {
  return signInOwner(requiredEnv('AI_OWNER_EMAIL'), requiredEnv('AI_OWNER_PASSWORD'))
}

function requiredEnv(name: string): string {
  const value = process.env[name]
  if (!value) {
    throw new Error(`Missing environment variable ${name} (see .envrc.example)`)
  }
  return value
}
