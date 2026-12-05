import { webcrypto } from "node:crypto";

export const CLIENT_ID = "community-test-client.apps.googleusercontent.com";
export const GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs";

const keyPair = await webcrypto.subtle.generateKey(
  {
    name: "RSASSA-PKCS1-v1_5",
    modulusLength: 2048,
    publicExponent: Uint8Array.of(1, 0, 1),
    hash: "SHA-256"
  },
  true,
  ["sign", "verify"]
);

const publicKey = await webcrypto.subtle.exportKey("jwk", keyPair.publicKey);
publicKey.kid = "test-google-key";
publicKey.alg = "RS256";
publicKey.use = "sig";

function encode(value) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

export async function createGoogleToken(subject = "community-user-123", audience = CLIENT_ID, authorizedParty = audience, keyId = publicKey.kid) {
  const header = encode({ alg: "RS256", typ: "JWT", kid: keyId });
  const now = Math.floor(Date.now() / 1000);
  const payload = encode({
    iss: "https://accounts.google.com",
    aud: audience,
    azp: authorizedParty,
    sub: subject,
    email: subject + "@example.com",
    email_verified: true,
    iat: now,
    exp: now + 3600
  });
  const content = header + "." + payload;
  const signature = await webcrypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    keyPair.privateKey,
    new TextEncoder().encode(content)
  );
  return content + "." + Buffer.from(signature).toString("base64url");
}

export const GOOGLE_TOKEN = await createGoogleToken();
export const GOOGLE_JWKS = { keys: [publicKey] };

export function mockGoogle() {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    if (String(input).startsWith(GOOGLE_JWKS_URL)) {
      return new Response(JSON.stringify(GOOGLE_JWKS), {
        status: 200,
        headers: { "content-type": "application/json", "cache-control": "public, max-age=3600" }
      });
    }
    return new Response("{}", { status: 404 });
  };
  return () => {
    globalThis.fetch = originalFetch;
  };
}
