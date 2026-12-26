/** A failure of the speech service; `status` = its HTTP status, if it answered. */
export class SpeechError extends Error {
  constructor(message, status) {
    super(message)
    this.status = status
  }
}

/** @param {number[]} keyStatuses the statuses with which the service rejects the key */
export async function failure(res, keyStatuses) {
  const text = await res.text()
  const error = new SpeechError(`${new URL(res.url).host}: ${res.status} ${text.slice(0, 1000)}`, res.status)
  error.retryAfter = Number(res.headers.get('retry-after'))
  error.badKey = keyStatuses.includes(res.status) || text.includes('API_KEY_INVALID')
  return error
}
