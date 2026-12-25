/** Hands the learner a file. Nothing leaves their computer. */
export function download(name: string, text: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  link.download = name;
  link.click();
  // Some browsers start reading the file a moment later.
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}
