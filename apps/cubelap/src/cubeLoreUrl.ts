function cubeLoreOrigin() {
  const override = import.meta.env.VITE_CUBELORE_URL
  if (override) {
    try {
      const url = new URL(override)
      if ((url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password) return url.origin
    } catch {
      // Fall back to the default origin when the override is invalid.
    }
  }
  return import.meta.env.DEV ? 'http://localhost:5174' : 'https://cubelore.app'
}

export function cubeLoreUrl(pathname = '/learn', search = '', hash = '') {
  return `${cubeLoreOrigin()}${pathname}${search}${hash}`
}
