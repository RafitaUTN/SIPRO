export function isNetworkError(reason: unknown) {
  const detail = typeof reason === 'object' && reason !== null && 'message' in reason ? String(reason.message) : String(reason);
  return /failed to fetch|fetch failed|networkerror|network request failed|load failed/i.test(detail);
}
export function userMessage(reason: unknown) {
  if (isNetworkError(reason)) return import.meta.env.MODE === 'localdebug'
    ? 'Se perdió la conexión con Supabase local. Conecta el teléfono por USB y reactiva la conexión ADB.'
    : 'No hay conexión con el servidor. Revisa la conexión e inténtalo de nuevo.';
  const detail = typeof reason === 'object' && reason !== null && 'message' in reason ? String(reason.message) : '';
  if (/invalid login credentials/i.test(detail)) return 'Correo o contraseña incorrectos.';
  return detail || 'No fue posible completar la operación. Inténtalo nuevamente.';
}

export async function readWithRetry<T extends { error: unknown }>(read: () => PromiseLike<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      const result = await read();
      if (!result.error || !isNetworkError(result.error) || attempt >= 2) return result;
    } catch (reason) {
      if (!isNetworkError(reason) || attempt >= 2) throw reason;
    }
    await new Promise(resolve => window.setTimeout(resolve, 500 * (attempt + 1)));
  }
}
