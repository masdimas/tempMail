const RELAY = '/api/mail';
const STORAGE_SID = 'tempmail_gm_sid_v1';
const STORAGE_ADDR = 'tempmail_gm_addr_v1';

const ADJECTIVES = ['cepat', 'biru', 'senja', 'awan', 'kilat', 'kecil', 'segar', 'tenang', 'aman', 'muda'];
const NOUNS = ['kucing', 'kopi', 'bintang', 'ombak', 'angin', 'daun', 'pixel', 'kota', 'lampu', 'ruang'];

function randomUsername() {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${adj}.${noun}${rand}`;
}

function sanitizeUsername(input) {
  return String(input || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
    .replace(/^\.+|\.+$/g, '');
}

window.tempMailApp = function tempMailApp() {
  return {
    sidToken: localStorage.getItem(STORAGE_SID) || '',
    address: localStorage.getItem(STORAGE_ADDR) || '',
    domain: 'guerrillamailblock.com',
    customUsername: '',
    messages: [],
    selectedMessage: null,
    viewMode: 'html',
    creating: false,
    loadingInbox: false,
    loadingDetail: false,
    autoRefresh: true,
    copied: false,
    lastChecked: '',
    errorMessage: '',
    timerId: null,

    async init() {
      if (this.sidToken && this.address) {
        this.domain = this.address.split('@')[1] || this.domain;
        await this.fetchMessages();
      } else {
        await this.initSession();
      }

      this.timerId = setInterval(() => {
        if (this.autoRefresh && this.sidToken && !document.hidden) {
          this.fetchMessages(true);
        }
      }, 10000);
    },

    async callRelay(params) {
      const qs = new URLSearchParams(params);
      if (this.sidToken && !qs.has('sid_token')) {
        qs.set('sid_token', this.sidToken);
      }
      const res = await fetch(`${RELAY}?${qs.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Error server (${res.status}).`);
      }
      if (data.sid_token) {
        this.sidToken = data.sid_token;
        localStorage.setItem(STORAGE_SID, this.sidToken);
      }
      return data;
    },

    applyAddress(addr) {
      this.address = String(addr || '').trim();
      if (this.address.includes('@')) {
        this.domain = this.address.split('@')[1];
      }
      localStorage.setItem(STORAGE_ADDR, this.address);
    },

    async initSession() {
      this.creating = true;
      this.errorMessage = '';
      try {
        const data = await this.callRelay({ f: 'get_email_address' });
        if (!data.email_addr) {
          throw new Error('Gagal mendapatkan alamat email dari server.');
        }
        this.applyAddress(data.email_addr);
        this.messages = [];
        this.selectedMessage = null;
        await this.fetchMessages();
      } catch (err) {
        this.errorMessage = err.message;
      } finally {
        this.creating = false;
      }
    },

    async createRandom() {
      this.creating = true;
      this.errorMessage = '';
      try {
        const user = randomUsername();
        const data = await this.callRelay({ f: 'set_email_user', email_user: user });
        if (!data.email_addr) {
          throw new Error('Gagal membuat alamat acak baru.');
        }
        this.applyAddress(data.email_addr);
        this.messages = [];
        this.selectedMessage = null;
        await this.fetchMessages();
      } catch (err) {
        this.errorMessage = err.message;
      } finally {
        this.creating = false;
      }
    },

    async setCustomUsername() {
      const clean = sanitizeUsername(this.customUsername);
      if (!clean || clean.length < 3) {
        this.errorMessage = 'Username minimal 3 karakter (huruf, angka, titik, underscore, atau dash).';
        return;
      }
      this.creating = true;
      this.errorMessage = '';
      try {
        const data = await this.callRelay({ f: 'set_email_user', email_user: clean });
        if (!data.email_addr) {
          throw new Error('Gagal mengganti username.');
        }
        this.customUsername = '';
        this.applyAddress(data.email_addr);
        this.messages = [];
        this.selectedMessage = null;
        await this.fetchMessages();
      } catch (err) {
        this.errorMessage = err.message;
      } finally {
        this.creating = false;
      }
    },

    async fetchMessages(silent = false) {
      if (!this.sidToken) return;
      if (!silent) this.loadingInbox = true;
      if (!silent) this.errorMessage = '';

      try {
        const data = await this.callRelay({ f: 'get_email_list', offset: '0' });
        this.messages = Array.isArray(data.list) ? data.list : [];
        this.lastChecked = new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit'
        });
      } catch (err) {
        if (!silent) this.errorMessage = err.message;
      } finally {
        if (!silent) this.loadingInbox = false;
      }
    },

    async openMessage(mailId) {
      this.loadingDetail = true;
      this.errorMessage = '';
      try {
        const data = await this.callRelay({ f: 'fetch_email', email_id: String(mailId) });
        this.selectedMessage = data;
        this.viewMode = 'html';
      } catch (err) {
        this.errorMessage = err.message;
      } finally {
        this.loadingDetail = false;
      }
    },

    async deleteMessage(mailId) {
      try {
        await this.callRelay({ f: 'del_email', email_id: String(mailId) });
        this.messages = this.messages.filter((m) => String(m.mail_id) !== String(mailId));
        if (this.selectedMessage && String(this.selectedMessage.mail_id) === String(mailId)) {
          this.selectedMessage = null;
        }
      } catch (err) {
        this.errorMessage = err.message;
      }
    },

    async copyAddress() {
      if (!this.address) return;
      try {
        await navigator.clipboard.writeText(this.address);
        this.copied = true;
        setTimeout(() => (this.copied = false), 1800);
      } catch {
        this.errorMessage = 'Gagal menyalin otomatis. Silakan salin manual.';
      }
    },

    stripHtml(html) {
      const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
      return (doc.body.textContent || '').trim();
    }
  };
};
