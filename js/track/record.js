/*
 * record.js - foto e video da tela de um tablet, sem biblioteca.
 *
 * O video e gravado enquanto a medida acontece: a tela e desenhada num canvas
 * de tamanho fixo, e o som vem da propria mesa do simulador. Quando o
 * resultado aparece, o arquivo ja esta pronto. MP4 onde o navegador grava MP4
 * (Chrome e Edge); senao, WebM.
 */
const TYPES = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.4d0028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];

export const canRecord = () => typeof MediaRecorder === 'function' && !!HTMLCanvasElement.prototype.captureStream;

export class Recorder {
  /** size: [largura, altura] da tela; k: quanto ampliar; sound: MediaStream ou null */
  constructor([w, h], k, sound) {
    const even = (v) => Math.round(v * k / 2) * 2;
    this.canvas = document.createElement('canvas'); this.canvas.width = even(w); this.canvas.height = even(h); this.k = this.canvas.width / w; this.ctx = this.canvas.getContext('2d', { alpha: false }); this.parts = [];
    const type = TYPES.find((t) => MediaRecorder.isTypeSupported(t)); this.ext = type && type.startsWith('video/mp4') ? 'mp4' : 'webm';
    const stream = this.canvas.captureStream(60); if (sound) sound.getAudioTracks().forEach((t) => stream.addTrack(t));
    this.rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 9e6, audioBitsPerSecond: 192e3 }); this.stream = stream;
    this.rec.ondataavailable = (e) => { if (e.data.size) this.parts.push(e.data); };
    this.over = new Promise((ok) => { this.rec.onstop = () => ok(new Blob(this.parts, { type: this.ext === 'mp4' ? 'video/mp4' : 'video/webm' })); this.rec.onerror = () => ok(null); });
  }
  /** so comeca depois do primeiro desenho: video nao abre em preto */
  draw(paint) { const c = this.ctx; c.setTransform(this.k, 0, 0, this.k, 0, 0); paint(c); if (this.rec.state === 'inactive' && !this.done) this.rec.start(1000); }
  stop() { this.done = true; if (this.rec.state !== 'inactive') this.rec.stop(); this.stream.getVideoTracks().forEach((t) => t.stop()); return this.over; }
  cancel() { this.stop(); this.parts = []; }
}

/** foto da tela no dobro do tamanho */
export function photo([w, h], paint, k = 2) {
  const cv = document.createElement('canvas'); cv.width = w * k; cv.height = h * k; const c = cv.getContext('2d', { alpha: false }); c.setTransform(k, 0, 0, k, 0, 0); paint(c); return new Promise((ok) => cv.toBlob(ok, 'image/png'));
}
export function save(blob, name) { const a = document.createElement('a'), url = URL.createObjectURL(blob); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); }
export const fileName = (...bits) => bits.join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
