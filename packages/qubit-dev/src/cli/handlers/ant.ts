async function noop(): Promise<void> {}

export async function logHandler(_logId?: string | number): Promise<void> {
  await noop()
}

export async function errorHandler(_index?: number): Promise<void> {
  await noop()
}

export async function exportHandler(
  _source: string,
  _outputFile: string,
): Promise<void> {
  await noop()
}

export async function taskCreateHandler(
  _subject: string,
  _options?: unknown,
): Promise<void> {
  await noop()
}

export async function taskListHandler(_options?: unknown): Promise<void> {
  await noop()
}

export async function taskGetHandler(
  _id: string,
  _options?: unknown,
): Promise<void> {
  await noop()
}

export async function taskUpdateHandler(
  _id: string,
  _options?: unknown,
): Promise<void> {
  await noop()
}

export async function taskDirHandler(_options?: unknown): Promise<void> {
  await noop()
}

export async function completionHandler(
  _shell: string,
  _options: unknown,
  _program: unknown,
): Promise<void> {
  await noop()
}