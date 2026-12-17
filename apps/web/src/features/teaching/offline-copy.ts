const escape = (text: string) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const safeName = (name: string) => name.replace(/[\\/:*?"<>|#%]+/g, '-');

function download(name: string, blob: Blob) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  // Some browsers start reading after this task, so the address is dropped a little later.
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

interface Item {
  title: string;
  url: string | null;
  fileName: string | null;
  resourceId: string | null;
}

/**
 * Saves the lesson for a classroom without network: every attached file and video, then one
 * HTML page that opens them from the same folder. `content` is already sanitised by the server.
 */
export async function saveLessonCopy(
  title: string,
  content: string,
  items: readonly Item[],
  fileUrl: (resourceId: string) => Promise<string>,
) {
  const list: string[] = [];
  for (const [index, item] of items.entries()) {
    if (!item.resourceId) {
      list.push(
        item.url?.startsWith('https://')
          ? `<li><a href="${escape(item.url)}">${escape(item.title)}</a> (cần mạng)</li>`
          : `<li>${escape(item.title)}</li>`,
      );
      continue;
    }
    const response = await fetch(await fileUrl(item.resourceId));
    if (!response.ok) throw new Error(`Không tải được tệp "${item.title}"`);
    const blob = await response.blob();
    // Numbered so that two files of one name stay apart, and the page knows what to open.
    const name = safeName(`${index + 1}-${item.fileName ?? item.title}`);
    download(name, blob);
    const href = escape(encodeURIComponent(name));
    const video = blob.type.startsWith('video/')
      ? `<br><video controls preload="metadata" style="max-width:100%" src="${href}"></video>`
      : '';
    list.push(`<li><a href="${href}">${escape(item.title)}</a>${video}</li>`);
  }
  const html = `<!doctype html><html lang="vi"><meta charset="utf-8"><title>${escape(title)}</title><body style="font-family:sans-serif;max-width:48rem;margin:auto;padding:1rem"><h1>${escape(title)}</h1><p>Để trang này và các tệp trong cùng một thư mục.</p>${content}<ul>${list.join('')}</ul></body></html>`;
  download(`${safeName(title)}.html`, new Blob([html], { type: 'text/html' }));
}
