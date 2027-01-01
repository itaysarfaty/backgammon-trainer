/**
 * Hands a file to the person. Apps on an iPhone's Home Screen can't always
 * download, so the share sheet comes first where it accepts the file.
 */
export async function shareOrDownload(name: string, content: string): Promise<void> {
  const file = new File([content], name, { type: 'application/json' });
  const isTouch = window.matchMedia('(pointer: coarse)').matches;
  if (isTouch && 'canShare' in navigator && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) throw error;
    }
    return;
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 60_000);
}
