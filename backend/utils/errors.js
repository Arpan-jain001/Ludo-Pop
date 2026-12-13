export class ClientError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}
export function check(condition, message, status = 400) {
  if (!condition) throw new ClientError(status, message)
}
export function failure(error) {
  if (error instanceof ClientError) return { status: error.status, data: { error: error.message } }
  if (error.code === 11000) return { status: 409, data: { error: 'Already taken. Please retry.' } }
  console.error('Request failed', error.name === 'ValidationError' ? 'schema' : 'server')
  return { status: 503, data: { error: 'Temporarily unavailable. Please retry.' } }
}
