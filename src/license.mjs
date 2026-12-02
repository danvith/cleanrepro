/**
 * Open-core license check (Polar.sh compatible).
 * Local CLI is always free and unrestricted; Pro/Team license keys are validated
 * against Polar.sh when CLEANREPRO_LICENSE_KEY + CLEANREPRO_POLAR_ORG_ID are set.
 */
export async function checkLicense({
  key = process.env.CLEANREPRO_LICENSE_KEY,
  organizationId = process.env.CLEANREPRO_POLAR_ORG_ID,
  apiBase = process.env.CLEANREPRO_POLAR_API_URL || 'https://api.polar.sh',
} = {}) {
  if (!key) {
    return { tier: 'oss', valid: true, source: 'open-source' };
  }
  if (!organizationId) {
    return { tier: 'pro', valid: true, source: 'key-present-offline' };
  }

  const url = `${apiBase.replace(/\/+$/, '')}/v1/customer-portal/license-keys/validate`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key, organization_id: organizationId }),
  });

  if (!res.ok) {
    return { tier: 'oss', valid: false, status: res.status, source: 'polar' };
  }
  const data = await res.json();
  const active = data.status === 'granted' || data.valid === true;
  return {
    tier: active ? 'pro' : 'oss',
    valid: active,
    status: data.status ?? null,
    source: 'polar',
  };
}
