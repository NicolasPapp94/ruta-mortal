// Cliente WebSocket con pedidos/respuestas simples.

export class Net {
  constructor() {
    this.ws = null;
    this.handlers = new Set();
    this.pending = new Map();
    this.rid = 0;
    this.ping = 0;
  }

  connect() {
    if (this.ws && this.ws.readyState <= 1) return this.ready;
    const url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
    this.ws = new WebSocket(url);
    this.ready = new Promise((resolve, reject) => {
      this.ws.onopen = () => resolve();
      this.ws.onerror = () => reject(new Error('No se pudo conectar al servidor'));
    });
    this.ws.onmessage = (ev) => {
      let m;
      try { m = JSON.parse(ev.data); } catch { return; }
      if (m.t === 'res') {
        const p = this.pending.get(m.rid);
        if (p) { this.pending.delete(m.rid); clearTimeout(p.timer); m.ok ? p.resolve(m) : p.reject(new Error(m.error || 'Error')); }
        return;
      }
      if (m.t === 'pong') { this.ping = Math.round(performance.now() - m.ts); return; }
      for (const h of this.handlers) h(m);
    };
    this.ws.onclose = () => {
      for (const p of this.pending.values()) { clearTimeout(p.timer); p.reject(new Error('Conexión cerrada')); }
      this.pending.clear();
      clearInterval(this.pingTimer);
      for (const h of this.handlers) h({ t: 'disconnected' });
    };
    clearInterval(this.pingTimer);
    this.pingTimer = setInterval(() => this.send('ping', { ts: performance.now() }), 2000);
    return this.ready;
  }

  on(fn) {
    this.handlers.add(fn);
    return () => this.handlers.delete(fn);
  }

  send(t, data = {}) {
    if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify({ t, ...data }));
  }

  request(t, data = {}) {
    return new Promise((resolve, reject) => {
      if (!this.ws || this.ws.readyState !== 1) return reject(new Error('Sin conexión'));
      const rid = ++this.rid;
      const timer = setTimeout(() => { this.pending.delete(rid); reject(new Error('El servidor no respondió')); }, 8000);
      this.pending.set(rid, { resolve, reject, timer });
      this.ws.send(JSON.stringify({ t, rid, ...data }));
    });
  }

  close() {
    clearInterval(this.pingTimer);
    if (this.ws) { this.ws.onclose = null; this.ws.close(); }
    this.ws = null;
  }

  get connected() {
    return !!this.ws && this.ws.readyState === 1;
  }
}
