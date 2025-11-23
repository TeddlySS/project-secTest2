// login.js
// login.js
import { supabase } from './supabaseClient.js';
import { setupNavUser } from './navAuth.js';
import { getOAuthRedirect } from './config.js';   // <--- เพิ่มบรรทัดนี้


// ---------- UI helper เล็ก ๆ ----------
function createParticles() {
  const container = document.getElementById('particles');
  if (!container) return;

  for (let i = 0; i < 50; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    p.style.left = Math.random() * 100 + '%';
    p.style.animationDelay = Math.random() * 15 + 's';
    p.style.animationDuration = (Math.random() * 10 + 10) + 's';
    container.appendChild(p);
  }
}

function showMessage(msg) {
  alert(msg);
}

// ---------- แปลง username → email (ถ้า login เป็น username) ----------
async function resolveLoginToEmail(loginValue) {
  // ถ้ามี @ อยู่แล้ว ถือว่าเป็น email ตรง ๆ
  if (loginValue.includes('@')) return loginValue;

  // ถ้าเป็น username → ไปหา email ใน table users
  try {
    // เปลี่ยนจาก .single() เป็น .maybeSingle() เพื่อจัดการกรณีไม่พบข้อมูลได้ดีกว่า
    const { data, error } = await supabase
      .from('users')
      .select('email')
      .eq('username', loginValue)
      .maybeSingle();

    console.log('Username lookup result:', { data, error, username: loginValue });

    if (error) {
      console.error('Database error:', error);
      throw new Error('เกิดข้อผิดพลาดในการค้นหาบัญชีผู้ใช้');
    }

    if (!data) {
      throw new Error('ไม่พบบัญชีผู้ใช้สำหรับ username นี้');
    }

    return data.email;
  } catch (err) {
    console.error('Error in resolveLoginToEmail:', err);
    throw err;
  }
}

// ---------- Login ด้วย email/username + password ----------
// ---------- Login ด้วย email/username + password ----------
async function handleLogin(e) {
  e.preventDefault();

  const loginForm = document.getElementById('loginForm');
  const usernameInput = document.getElementById('username');
  const passwordInput = document.getElementById('password');
  const loginBtn = document.querySelector('.login-btn');

  if (!loginForm || !usernameInput || !passwordInput || !loginBtn) {
    console.error('Login form elements not found');
    return;
  }

  const loginValue = usernameInput.value.trim();
  const password = passwordInput.value.trim();

  if (!loginValue || !password) {
    showMessage('กรุณากรอกข้อมูลให้ครบ');
    return;
  }

  // เปลี่ยนสถานะปุ่ม
  loginBtn.disabled = true;
  const originalText = loginBtn.textContent;
  loginBtn.textContent = 'Signing in...';

  try {
    let email;

    // ถ้ากรอกเป็นอีเมล
    if (loginValue.includes('@')) {
      email = loginValue;
      console.log('Logging in with email:', email);
    } else {
      // ถ้ากรอกเป็น username → หา email จาก table users
      console.log('Attempting to resolve username:', loginValue);
      email = await resolveLoginToEmail(loginValue);
      console.log('Resolved username to email:', email);
    }

    // เรียก Supabase Auth
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      console.error('Supabase auth error:', error);

      let errorMessage = 'เข้าสู่ระบบไม่สำเร็จ';
      if (error.message?.includes('Invalid login credentials')) {
        errorMessage = 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';
      } else if (error.message?.includes('Email not confirmed')) {
        errorMessage = 'กรุณายืนยันอีเมลก่อนเข้าสู่ระบบ';
      } else if (error.message) {
        errorMessage = error.message;
      }

      showMessage(errorMessage);
      return;
    }

    if (!data || !data.user) {
      console.error('No user returned from supabase:', data);
      showMessage('ไม่สามารถดึงข้อมูลผู้ใช้ได้');
      return;
    }

    console.log('Login successful for:', data.user.email);

    // เก็บข้อมูลพื้นฐานไว้ใช้ต่อ (optional)
    const user = data.user;
    localStorage.setItem(
      'currentUser',
      JSON.stringify({ id: user.id, email: user.email })
    );

    // อัปเดต navbar ให้เป็นโหมด user
    await setupNavUser();

    // redirect ไปหน้า home / challenge
    window.location.href = 'home.html';
  } catch (err) {
    console.error('Login error:', err);
    showMessage(err?.message || 'เกิดข้อผิดพลาดในการเข้าสู่ระบบ');
  } finally {
    // ไม่ว่าผลจะเป็นยังไง ปุ่มต้องกลับสภาพเดิม
    loginBtn.disabled = false;
    loginBtn.textContent = originalText;
  }
}


// ---------- Google OAuth ----------
async function signInWithGoogle() {
  const googleBtn = document.getElementById('googleSignInBtn');
  if (!googleBtn) return;

  googleBtn.disabled = true;
  const originalHtml = googleBtn.innerHTML;
  googleBtn.innerHTML = 'Connecting to Google...';

  try {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: getOAuthRedirect(),
      },
    });

    if (error) {
      console.error('Google OAuth error:', error);
      showMessage(
        'ไม่สามารถเชื่อมต่อ Google ได้: ' + (error.message || 'unknown error'),
      );
    }
    // Supabase จะ redirect ไป Google ให้เอง
  } catch (err) {
    console.error('Google sign in error:', err);
    showMessage('เกิดข้อผิดพลาดในการเชื่อมต่อ Google');
  } finally {
    googleBtn.disabled = false;
    googleBtn.innerHTML = originalHtml;
  }
}

// ---------- เช็ค session เดิม ----------
async function checkExistingSession() {
  try {
    // ขอ session ปัจจุบันจาก Supabase
    const { data, error } = await supabase.auth.getSession();

    if (error) {
      console.error('Session check error:', error.message || error);
      return;
    }

    const session = data?.session;

    // ถ้าไม่มี session ก็อยู่หน้า login ตามปกติ
    if (!session) {
      console.log('No existing session, stay on login page');
      return;
    }

    // มี session อยู่แล้ว (ล็อกอินอยู่แล้ว)
    console.log('Existing session found for:', session.user?.email);

    // อัปเดต navbar ให้เป็นโหมด user
    await setupNavUser();

    // ถ้ามี query ?redirect=/somepage ให้ส่งกลับไปหน้านั้น
    const params = new URLSearchParams(window.location.search);
    const redirectTo = params.get('redirect');

    if (redirectTo) {
      window.location.href = redirectTo;
    } else {

      console.log('User already signed in, but staying on login page (no redirect param).');
    }
  } catch (err) {
    console.error('Error checking session:', err);
  }
}


// ---------- Ready ----------
document.addEventListener('DOMContentLoaded', () => {
  console.log('Login page loaded');
  
  // particles สวย ๆ
  createParticles();

  // bind form
  const loginForm = document.getElementById('loginForm');
  if (loginForm) {
    loginForm.addEventListener('submit', handleLogin);
    console.log('Login form bound');
  }

  // bind google
  const googleBtn = document.getElementById('googleSignInBtn');
  if (googleBtn) {
    googleBtn.addEventListener('click', (e) => {
      e.preventDefault();
      signInWithGoogle();
    });
    console.log('Google button bound');
  }

  checkExistingSession();
});