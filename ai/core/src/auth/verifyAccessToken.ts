import { createRemoteJWKSet, jwtVerify } from 'jose'
import { supabaseUrl } from '../env.ts'

// Supabase signs access tokens with asymmetric keys (ES256); the public keys
// are published at this JWKS URL. jose caches them between calls.
const jwks = createRemoteJWKSet(new URL(`${supabaseUrl}/auth/v1/.well-known/jwks.json`))

export type VerifiedUser = { userId: string }

/**
 * Verifies a Supabase access token (signature, expiry, issuer, audience).
 * Throws when the token is missing, expired or not from this project.
 */
export async function verifyAccessToken(token: string): Promise<VerifiedUser> {
  const { payload } = await jwtVerify(token, jwks, {
    issuer: `${supabaseUrl}/auth/v1`,
    audience: 'authenticated',
  })
  if (!payload.sub) throw new Error('token has no subject')
  return { userId: payload.sub }
}
