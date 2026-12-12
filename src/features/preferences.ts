const key = 'type:appearance'
export let preferences = { size: 15, spacing: 1.6, accent: '', background: '', sound: false }
export function customize(next: typeof preferences, persist = true) {
  preferences = next
  const style = document.documentElement.style
  style.setProperty('--editor-size', next.size + 'px')
  style.setProperty('--editor-spacing', String(next.spacing))
  style.setProperty('--accent', /^#[0-9a-f]{6}$/i.test(next.accent) ? next.accent : '')
  style.setProperty('--editor-bg', /^#[0-9a-f]{6}$/i.test(next.background) ? next.background : '')
  const rgb = next.background
    .match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i)
    ?.slice(1)
    .map((v) => parseInt(v, 16))
  style.setProperty(
    '--editor-ink',
    rgb ? (rgb[0]! * 299 + rgb[1]! * 587 + rgb[2]! * 114 > 140000 ? '#111' : '#fff') : '',
  )
  if (persist)
    try {
      localStorage.setItem(key, JSON.stringify(next))
    } catch {
      /* session only */
    }
}
let audio: AudioContext | undefined
export function setup() {
  try {
    customize({ ...preferences, ...JSON.parse(localStorage.getItem(key) ?? '{}') }, false)
  } catch {
    /* use defaults */
  }
  document.addEventListener('click', (e) => {
    if (
      !preferences.sound ||
      !(e.target instanceof Element) ||
      !e.target.closest('button') ||
      !window.AudioContext
    )
      return
    audio ??= new AudioContext()
    const oscillator = audio.createOscillator(),
      gain = audio.createGain()
    oscillator.frequency.value = 720
    gain.gain.value = 0.027
    gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.045)
    oscillator.connect(gain).connect(audio.destination)
    oscillator.start()
    oscillator.stop(audio.currentTime + 0.05)
  })
}
