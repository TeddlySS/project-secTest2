// navAuth.js - simple & robust navbar sync
import { supabase } from './supabaseClient.js';

// helper สำหรับโหมด guest
function showGuestNav() {
  const signInBtn = document.getElementById('navSignInBtn');
  const profileBtn = document.getElementById('navProfileBtn');

  if (!signInBtn || !profileBtn) return;

  signInBtn.style.display = 'inline-flex';
  profileBtn.style.display = 'none';
}

// helper สำหรับโหมด user
function showUserNav(displayName, avatarUrl) {
  const signInBtn = document.getElementById('navSignInBtn');
  const profileBtn = document.getElementById('navProfileBtn');
  const avatarImg = document.getElementById('navAvatar');
  const usernameSpan = document.getElementById('navUsername');

  if (!signInBtn || !profileBtn) {
    console.log('[navAuth] nav elements not found on this page');
    return;
  }

  // fallback รูป / ชื่อ
  const safeName = displayName || 'Player';
  let safeAvatar = avatarUrl;
  if (!safeAvatar) {
    const encoded = encodeURIComponent(safeName);
    safeAvatar =
      `https://ui-avatars.com/api/?name=${encoded}` +
      `&size=200&background=00ff88&color=0a0e27&bold=true`;
  }

  if (avatarImg) avatarImg.src = safeAvatar;
  if (usernameSpan) usernameSpan.textContent = safeName;

  signInBtn.style.display = 'none';
  profileBtn.style.display = 'inline-flex';
}

// ฟังก์ชันหลัก เอาไว้เรียกจากแต่ละหน้า
export async function setupNavUser() {
  const signInBtn = document.getElementById('navSignInBtn');
  const profileBtn = document.getElementById('navProfileBtn');

  // ถ้าหน้านี้ไม่มีโครง nav สำหรับ user ก็จบเลย
  if (!signInBtn || !profileBtn) {
    console.log('[navAuth] No nav user area on this page');
    return;
  }

  try {
    const { data, error } = await supabase.auth.getSession();

    if (error) {
      console.error('[navAuth] getSession error:', error);
      showGuestNav();
      return;
    }

    const session = data?.session;

    if (!session || !session.user) {
      console.log('[navAuth] No active session -> guest mode');
      showGuestNav();
      return;
    }

    const user = session.user;
    console.log('[navAuth] Found session for:', user.email);

    // ตั้งชื่อแสดงผลจาก metadata หรือ email
    const displayName =
      user.user_metadata?.full_name ||
      user.user_metadata?.name ||
      (user.email ? user.email.split('@')[0] : 'Player');

    const avatarUrl =
      user.user_metadata?.avatar_url ||
      user.user_metadata?.picture ||
      null;

    showUserNav(displayName, avatarUrl);
  } catch (err) {
    console.error('[navAuth] Unexpected error:', err);
    showGuestNav();
  }
}

// subscribe ฟัง event เปลี่ยนสถานะ auth
let authListenerInitialized = false;

if (!authListenerInitialized) {
  supabase.auth.onAuthStateChange(async (event, session) => {
    console.log('Auth state changed:', event, session?.user?.email);

    if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION' || event === 'TOKEN_REFRESHED') {
      await setupNavUser();
    } else if (event === 'SIGNED_OUT') {
      showGuestNav();
    }
  });

  authListenerInitialized = true;
}
