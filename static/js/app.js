// VULN-04: Hardcoded internal API key — discoverable by reading this JS file
const INTERNAL_API_KEY = "demo_sk_live_0000FAKE0000";
const INTERNAL_STATS_ENDPOINT = "/api/internal/stats";

// App state
let currentUser = null;

function getCsrfToken() {
  const match = document.cookie.match(/formly-csrf-token=([^;]+)/);
  return match ? match[1] : null;
}

async function doLogin() {
  const email = document.getElementById('login-email').value;
  const password = document.getElementById('login-password').value;

  const res = await fetch('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });

  const data = await res.json();
  if (data.success) {
    currentUser = data.user;
    document.getElementById('login-modal').style.display = 'none';
    showDashboard();
  } else {
    alert('Login failed: ' + data.error);
  }
}

async function doLogout() {
  await fetch('/auth/logout', { method: 'POST' });
  currentUser = null;
  document.getElementById('dashboard').style.display = 'none';
  document.getElementById('dashboard-link').style.display = 'none';
  document.getElementById('logout-link').style.display = 'none';
  document.getElementById('login-link').style.display = 'inline';
}

async function showDashboard() {
  document.getElementById('login-link').style.display = 'none';
  document.getElementById('dashboard-link').style.display = 'inline';
  document.getElementById('logout-link').style.display = 'inline';
  document.getElementById('dashboard').style.display = 'block';

  const planBadge = currentUser.plan === 'pro'
    ? '<span class="status-badge badge-pro">PRO</span>'
    : '<span class="status-badge badge-free">FREE</span>';

  document.getElementById('user-info').innerHTML =
    `<strong>${currentUser.displayName}</strong> (${currentUser.email}) ${planBadge}`;

  // Show pro settings section only for pro users (frontend-only gate — the bug)
  if (currentUser.plan === 'pro') {
    document.getElementById('settings-section').style.display = 'block';
  } else {
    document.getElementById('settings-section').style.display = 'none';
  }

  const formsRes = await fetch('/admin/forms');
  if (formsRes.ok) {
    const forms = await formsRes.json();
    let html = '<h3>Your Forms</h3>';
    forms.forEach(f => {
      html += `<div class="form-item">
        <span>${f.title}</span>
        <a href="/form/${f.publicId}" target="_blank">View →</a>
      </div>`;
    });
    document.getElementById('forms-list').innerHTML = html;
  }
}

async function saveFavicon() {
  const url = document.getElementById('favicon-url').value;
  const csrf = getCsrfToken();

  const res = await fetch('/admin/organization/saveSettings', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Formly-Csrf-Token': csrf
    },
    body: JSON.stringify({
      settings: {
        branding: { faviconUrl: url },
        security: { restrictServicesToCurrentWorkspace: false }
      }
    })
  });

  const data = await res.json();
  if (data.success) {
    alert('Favicon saved!');
  } else {
    alert('Error: ' + JSON.stringify(data));
  }
}

// Internal stats fetcher (uses leaked key — VULN-04)
async function fetchInternalStats() {
  const res = await fetch(INTERNAL_STATS_ENDPOINT, {
    headers: { 'X-Internal-Api-Key': INTERNAL_API_KEY }
  });
  return res.json();
}

// Event listeners
document.addEventListener('DOMContentLoaded', () => {
  const loginLink = document.getElementById('login-link');
  const dashboardLink = document.getElementById('dashboard-link');
  const logoutLink = document.getElementById('logout-link');

  if (loginLink) {
    loginLink.addEventListener('click', (e) => {
      e.preventDefault();
      document.getElementById('login-modal').style.display = 'flex';
    });
  }

  if (dashboardLink) {
    dashboardLink.addEventListener('click', (e) => {
      e.preventDefault();
      showDashboard();
    });
  }

  if (logoutLink) {
    logoutLink.addEventListener('click', (e) => {
      e.preventDefault();
      doLogout();
    });
  }

  // Check existing session
  fetch('/auth/me').then(r => {
    if (r.ok) return r.json();
    throw new Error('Not logged in');
  }).then(user => {
    currentUser = user;
    showDashboard();
  }).catch(() => {});
});
