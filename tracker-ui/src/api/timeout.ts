import { ApiError } from './errors'

export async function withTimeout<T>(
  request: Promise<T>,
  timeout = 10000,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined

  try {
    return await Promise.race([
      request,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => {
          reject(new ApiError('Request timed out.', 408))
        }, timeout)
      }),
    ])
  } finally {
    if (timer) clearTimeout(timer)
  }
}