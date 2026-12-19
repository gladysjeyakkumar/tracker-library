
export async function withTimeout<T>(
  request: Promise<T>,
  timeout = 10000
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined

  try {
    return await Promise.race([
      request,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error('Request timed out'))
        }, timeout)
      }),
    ])
  } finally {
    if (timer) clearTimeout(timer)
  }
}

export function validateRecordsResponse(data: unknown) {
  if (
    typeof data !== 'object' ||
    data === null ||
    !('records' in data) ||
    !('total' in data) ||
    !Array.isArray(data.records) ||
    typeof data.total !== 'number'
  ) {
    throw new Error('Invalid API response')
  }

  return data
}
