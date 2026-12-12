// Normalize browser recorder codecs to a short, mono 16 kHz MP3 file for transcription.
export async function voiceFile(file: Blob) {
  const context = new AudioContext()
  try {
    const input = await context.decodeAudioData(await file.arrayBuffer())
    if (!input.duration || input.duration > 61)
      throw Error('Use a voice clip under one minute.')
    const offline = new OfflineAudioContext(
      1,
      Math.ceil(input.duration * 16000),
      16000,
    )
    const src = offline.createBufferSource()
    src.buffer = input
    src.connect(offline.destination)
    src.start()
    const samples = (await offline.startRendering()).getChannelData(0)

    const { Mp3Encoder } = await import('@breezystack/lamejs')
    const encoder = new Mp3Encoder(1, 16000, 24)
    const pcm = new Int16Array(samples.length)
    let peak = 0
    samples.forEach((v, i) => {
      peak = Math.max(peak, Math.abs(v))
      pcm[i] = Math.max(-1, Math.min(1, v)) * 32767
    })
    if (peak < 0.003)
      throw Error('No speech detected. Check your microphone and try again.')
    const chunks: Uint8Array<ArrayBuffer>[] = []
    for (let i = 0; i < pcm.length; i += 1152)
      chunks.push(
        new Uint8Array(encoder.encodeBuffer(pcm.subarray(i, i + 1152))),
      )
    chunks.push(new Uint8Array(encoder.flush()))
    return new File(chunks, 'voice.mp3', { type: 'audio/mpeg' })
  } finally {
    await context.close()
  }
}
