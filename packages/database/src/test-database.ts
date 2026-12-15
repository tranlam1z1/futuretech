/** Integration tests never touch the development database. */
export function testDatabaseUrl(url: string): string {
  const target = new URL(url);
  target.pathname = `${target.pathname.replace(/_test$/, '')}_test`;
  return target.toString();
}
