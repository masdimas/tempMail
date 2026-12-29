const API_BASE = 'https://api.mail.gw';
const STORAGE_KEY_ACCOUNTS = 'tempmail_free_accounts_v1';
const STORAGE_KEY_ACTIVE = 'tempmail_free_active_v1';

const ADJECTIVES = ['cepat', 'biru', 'senja', 'awan', 'kilat', 'kecil', 'segar', 'tenang', 'aman', 'muda'];
const NOUNS = ['kucing', 'kopi', 'bintang', 'ombak', 'angin', 'daun', 'pixel', 'kota', 'lampu', 'ruang'];

function randomUsername() {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${adj}.${noun}${rand}`;
}

function randomPassword() {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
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
    domains: [],
    selectedDomain: '',
    accounts: [],
    activeAccount: null,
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
      this.loadAccounts();
      await this.fetchDomains();

      if (this.activeAccount && this.activeAccount.token) {
        await this.fetchMessages();
      } else if (this.selectedDomain) {
        await this.createRandomAccount();
      }

      this.timerId = setInterval(() => {
        if (this.autoRefresh && this.activeAccount && !document.hidden) {
          this.fetchMessages(true);
        }
      }, 10000);
    },

    loadAccounts() {
      try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY_ACCOUNTS) || '[]');
        this.accounts = Array.isArray(saved) ? saved.slice(0, 6) : [];
        const activeAddr = localStorage.getItem(STORAGE_KEY_ACTIVE);
        this.activeAccount =
          this.accounts.find((a) => a.address === activeAddr) || this.accounts[0] || null;
      } catch {
        this.accounts = [];
        this.activeAccount = null;
      }
    },

    saveAccounts() {
      localStorage.setItem(STORAGE_KEY_ACCOUNTS, JSON.stringify(this.accounts.slice(0, 6)));
      if (this.activeAccount) {
        localStorage.setItem(STORAGE_KEY_ACTIVE, this.activeAccount.address);
      }
    },

    async fetchDomains() {
      try {
        const res = await fetch(`${API_BASE}/domains`);
        if (!res.ok) throw new Error(`Gagal memuat domain (${res.status})`);
        const data = await res.json();
        const items = data['hydra:member'] || [];
        this.domains = items.filter((d) => d.isActive !== false).map((d) => d.domain);
        if (this.domains.length > 0 && !this.selectedDomain) {
          this.selectedDomain = this.domains[0];
        }
      } catch (err) {
        this.errorMessage = `Tidak bisa mengambil daftar domain dari Mail.gw: ${err.message}`;
      }
    },

    async createAccount(username) {
      if (!this.selectedDomain && this.domains.length === 0) {
        await this.fetchDomains();
      }
      if (!this.selectedDomain) {
        if (!this.errorMessage) {
          this.errorMessage = 'Domain aktif tidak tersedia saat ini.';
        }
        return;
      }

      this.creating = true;
      this.errorMessage = '';

      const address = `${username}@${this.selectedDomain}`;
      const password = randomPassword();

      try {
        // 1. Buat akun sementara di Mail.gw
        const createRes = await fetch(`${API_BASE}/accounts`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ address, password })
        });

        if (createRes.status === 429) {
          throw new Error('Terkena rate limit Mail.gw. Tunggu beberapa detik lalu coba lagi.');
        }

        const createData = await createRes.json().catch(() => ({}));
        if (!createRes.ok) {
          throw new Error(createData['hydra:description'] || createData.detail || `Gagal membuat akun (${createRes.status})`);
        }

        // 2. Ambil Bearer token
        const tokenRes = await fetch(`${API_BASE}/token`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ address, password })
        });

        const tokenData = await tokenRes.json().catch(() => ({}));
        if (!tokenRes.ok || !tokenData.token) {
          throw new Error('Akun dibuat, tapi gagal mengambil token login.');
        }

        const account = {
          id: createData.id,
          address,
          password,
          token: tokenData.token
        };

        this.accounts = [account, ...this.accounts.filter((a) => a.address !== address)].slice(0, 6);
        this.activeAccount = account;
        this.messages = [];
        this.selectedMessage = null;
        this.saveAccounts();
        await this.fetchMessages();
      } catch (err) {
        this.errorMessage = err.message;
      } finally {
        this.creating = false;
      }
    },

    async createRandomAccount() {
      await this.createAccount(randomUsername());
    },

    async createCustomAccount() {
      const clean = sanitizeUsername(this.customUsername);
      if (!clean || clean.length < 3) {
        this.errorMessage = 'Username minimal 3 karakter (huruf, angka, titik, underscore, atau dash).';
        return;
      }
      this.customUsername = '';
      await this.createAccount(clean);
    },

    async switchAccount(address) {
      const found = this.accounts.find((a) => a.address === address);
      if (!found) return;
      this.activeAccount = found;
      this.selectedMessage = null;
      this.messages = [];
      this.saveAccounts();
      await this.fetchMessages();
    },

    async refreshToken() {
      if (!this.activeAccount) return false;
      try {
        const res = await fetch(`${API_BASE}/token`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            address: this.activeAccount.address,
            password: this.activeAccount.password
          })
        });
        const data = await res.json();
        if (!res.ok || !data.token) return false;
        this.activeAccount.token = data.token;
        this.saveAccounts();
        return true;
      } catch {
        return false;
      }
    },

    async fetchMessages(silent = false, retried = false) {
      if (!this.activeAccount) return;
      if (!silent) this.loadingInbox = true;
      if (!silent) this.errorMessage = '';

      try {
        const res = await fetch(`${API_BASE}/messages`, {
          headers: { Authorization: `Bearer ${this.activeAccount.token}` }
        });

        if (res.status === 401 && !retried) {
          const ok = await this.refreshToken();
          if (ok) return this.fetchMessages(silent, true);
        }
        if (res.status === 429) {
          if (!silent) this.errorMessage = 'Terlalu banyak request. Tunggu sebentar.';
          return;
        }
        if (!res.ok) throw new Error(`Gagal memuat inbox (${res.status})`);

        const data = await res.json();
        this.messages = data['hydra:member'] || [];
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

    async openMessage(id, retried = false) {
      if (!this.activeAccount) return;
      this.loadingDetail = true;
      this.errorMessage = '';

      try {
        const res = await fetch(`${API_BASE}/messages/${encodeURIComponent(id)}`, {
          headers: { Authorization: `Bearer ${this.activeAccount.token}` }
        });
        if (res.status === 401 && !retried) {
          const ok = await this.refreshToken();
          if (ok) return this.openMessage(id, true);
        }
        if (!res.ok) throw new Error(`Gagal membuka email (${res.status})`);

        const data = await res.json();
        this.selectedMessage = data;
        this.viewMode = this.hasHtml(data) ? 'html' : 'text';
      } catch (err) {
        this.errorMessage = err.message;
      } finally {
        this.loadingDetail = false;
      }
    },

    async deleteMessage(id) {
      if (!this.activeAccount) return;
      try {
        const res = await fetch(`${API_BASE}/messages/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${this.activeAccount.token}` }
        });
        if (!res.ok && res.status !== 204) {
          throw new Error(`Gagal menghapus email (${res.status})`);
        }
        this.messages = this.messages.filter((m) => m.id !== id);
        if (this.selectedMessage && this.selectedMessage.id === id) {
          this.selectedMessage = null;
        }
      } catch (err) {
        this.errorMessage = err.message;
      }
    },

    async copyAddress() {
      if (!this.activeAccount) return;
      try {
        await navigator.clipboard.writeText(this.activeAccount.address);
        this.copied = true;
        setTimeout(() => (this.copied = false), 1800);
      } catch {
        this.errorMessage = 'Gagal menyalin otomatis. Silakan salin manual.';
      }
    },

    hasHtml(msg) {
      if (!msg || !msg.html) return false;
      if (Array.isArray(msg.html)) return msg.html.join('').trim().length > 0;
      return String(msg.html).trim().length > 0;
    },

    getHtmlBody(msg) {
      if (!msg || !msg.html) return '';
      return Array.isArray(msg.html) ? msg.html.join('\n') : String(msg.html);
    },

    formatTime(iso) {
      if (!iso) return '';
      return new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    },

    formatDateTime(iso) {
      if (!iso) return '';
      return new Date(iso).toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    },

    formatBytes(bytes) {
      const n = Number(bytes || 0);
      if (n < 1024) return `${n} B`;
      if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
      return `${(n / (1024 * 1024)).toFixed(1)} MB`;
    }
  };
};
