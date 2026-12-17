const escape = (text: string) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * One HTML file with the lesson text and links, to open when the classroom network is down.
 * `content` is already sanitised by the server. Stored files are not included: their
 * download links expire, so the teacher downloads them separately.
 */
export function saveLessonCopy(
  title: string,
  content: string,
  items: readonly { title: string; url: string | null; fileName: string | null }[],
) {
  const list = items
    .map((i) => {
      if (i.url?.startsWith('https://')) {
        return `<li><a href="${escape(i.url)}">${escape(i.title)}</a></li>`;
      }
      return `<li>${escape(i.title)}${i.fileName ? ` (tệp: ${escape(i.fileName)})` : ''}</li>`;
    })
    .join('');
  const html = `<!doctype html><html lang="vi"><meta charset="utf-8"><title>${escape(title)}</title><body style="font-family:sans-serif;max-width:48rem;margin:auto;padding:1rem"><h1>${escape(title)}</h1>${content}<ul>${list}</ul></body></html>`;
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
  link.download = `${title.replace(/[\\/:*?"<>|]+/g, '-')}.html`;
  link.click();
  URL.revokeObjectURL(link.href);
}
