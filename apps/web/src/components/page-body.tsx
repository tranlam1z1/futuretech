/** Text that the server already cleaned (allow-list of tags, https links only) on save and read. */
export function PageBody({ html }: { html: string }) {
  return <div className="lesson-content max-w-3xl" dangerouslySetInnerHTML={{ __html: html }} />;
}
