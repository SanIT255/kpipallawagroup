interface Downloads { save(file: { filename: string; data: Blob }): Promise<unknown> }
declare global {
  interface Window { claude?: { use(name: 'downloads'): Promise<Downloads | null> } }
}

const ready = window.claude?.use('downloads').catch(() => null)

/** Di claude.ai unduhan lewat izin halaman. Di tempat lain memakai unduhan browser biasa. */
export async function saveFile(filename: string, data: Blob): Promise<void> {
  if (ready) {
    const downloads = await ready
    if (!downloads) throw new Error('Unduhan tidak tersedia di tampilan ini.')
    await downloads.save({ filename, data })
    return
  }
  const url = URL.createObjectURL(data)
  Object.assign(document.createElement('a'), { href: url, download: filename }).click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
