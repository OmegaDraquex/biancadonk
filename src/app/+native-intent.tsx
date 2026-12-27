export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  try {
    if (
      path.includes('oauth2redirect') ||
      path.includes('com.googleusercontent.apps.')
    ) {
      return '/';
    }
    return path;
  } catch {
    return '/';
  }
}
