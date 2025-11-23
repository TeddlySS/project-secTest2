// profile.js (เวอร์ชันแก้ใหม่)
import { supabase } from './supabaseClient.js';
import { setupNavUser } from './navAuth.js';

let userData = null;
let editMode = false;
let passwordVerified = false;

document.addEventListener('DOMContentLoaded', async () => {
  createParticles();
  await setupNavUser();
  await loadUserData();
});

// ============================
// UI: particles
// ============================
function createParticles() {
  const container = document.getElementById('particles');
  if (!container) return;

  for (let i = 0; i < 70; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    p.style.left = Math.random() * 100 + '%';
    p.style.animationDelay = Math.random() * 15 + 's';
    p.style.animationDuration = (Math.random() * 10 + 10) + 's';
    container.appendChild(p);
  }
}

// ============================
// Load user data
// ============================
async function loadUserData() {
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;

    if (!data.session) {
      window.location.href = 'login.html';
      return;
    }

    const email = data.session.user.email;

    const { data: profile, error: profileError } = await supabase
      .from('users')
      .select('user_id, username, display_name, email, avatar, role, score, created_at, two_factor_enabled, status')
      .eq('email', email)
      .single();

    if (profileError) throw profileError;

    // Count solved
    const { count: solvedCount } = await supabase
      .from('submissions')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', profile.user_id)
      .eq('is_correct', true);

    // Total submissions
    const { count: totalSubmissions } = await supabase
      .from('submissions')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', profile.user_id);

    // Rank = จำนวน user ที่ score มากกว่า + 1
    const { count: higherRankUsers } = await supabase
      .from('users')
      .select('*', { count: 'exact', head: true })
      .gt('score', profile.score || 0);

    const rank = (higherRankUsers || 0) + 1;
    const accuracy = totalSubmissions > 0 ? (solvedCount / totalSubmissions) * 100 : 0;

    const memberSince = new Date(profile.created_at).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    userData = {
      user_id: profile.user_id,
      username: profile.username,
      displayName: profile.display_name || profile.username,
      email: profile.email,
      avatar:
        profile.avatar ||
        `https://ui-avatars.com/api/?name=${encodeURIComponent(
          profile.display_name || profile.username || 'User',
        )}&size=200&background=random&color=fff&bold=true`,
      role: profile.role || 'user',
      score: profile.score || 0,
      rank,
      solvedChallenges: solvedCount || 0,
      accuracy,
      memberSince,
      twoFactorEnabled: !!profile.two_factor_enabled,
      status: profile.status || 'active',
    };

    updateUI();
  } catch (err) {
    console.error('loadUserData error:', err);
    alert('ไม่สามารถโหลดข้อมูลผู้ใช้ได้');
  }
}

// ============================
// Update UI
// ============================
function updateUI() {
  if (!userData) return;

  document.getElementById('displayUsername').textContent = '@' + userData.username;
  document.getElementById('userRole').textContent = userData.role.toUpperCase();
  document.getElementById('userScore').textContent = userData.score;
  document.getElementById('userRank').textContent = '#' + userData.rank;
  document.getElementById('solvedChallenges').textContent = userData.solvedChallenges;

  const usernameInput = document.getElementById('username');
  const dispNameInput = document.getElementById('displayName');
  const emailInput = document.getElementById('email');
  const memSinceInput = document.getElementById('memberSince');
  const avatarImg = document.getElementById('avatarPreview');
  const twoFactorToggle = document.getElementById('twoFactorToggle');

  if (usernameInput) usernameInput.value = userData.username;
  if (dispNameInput) dispNameInput.value = userData.displayName;
  if (emailInput) emailInput.value = userData.email;
  if (memSinceInput) memSinceInput.value = userData.memberSince;
  if (avatarImg) avatarImg.src = userData.avatar;
  if (twoFactorToggle) twoFactorToggle.checked = userData.twoFactorEnabled;
}

// ============================
// Edit display name
// ============================
function toggleEditMode() {
  editMode = !editMode;

  const dispNameInput = document.getElementById('displayName');
  const editBtn = document.getElementById('editAccountBtn');
  const saveBtn = document.getElementById('saveAccountBtn');
  const cancelBtn = document.getElementById('cancelAccountBtn');

  if (!dispNameInput || !editBtn || !saveBtn || !cancelBtn) return;

  dispNameInput.disabled = !editMode;
  editBtn.style.display = editMode ? 'none' : 'inline-flex';
  saveBtn.style.display = editMode ? 'inline-flex' : 'none';
  cancelBtn.style.display = editMode ? 'inline-flex' : 'none';
}

async function saveAccountChanges() {
  if (!userData) return;
  const dispNameInput = document.getElementById('displayName');
  if (!dispNameInput) return;

  const newDisplayName = dispNameInput.value.trim();
  if (!newDisplayName) {
    alert('Display name ห้ามว่าง');
    return;
  }

  try {
    const { error } = await supabase
      .from('users')
      .update({ display_name: newDisplayName })
      .eq('user_id', userData.user_id);

    if (error) throw error;

    userData.displayName = newDisplayName;
    toggleEditMode();
    updateUI();
    alert('บันทึกข้อมูลเรียบร้อย');
  } catch (err) {
    console.error('saveAccountChanges error:', err);
    alert('บันทึกข้อมูลไม่สำเร็จ');
  }
}

function cancelAccountChanges() {
  editMode = false;
  updateUI();
  const dispNameInput = document.getElementById('displayName');
  const editBtn = document.getElementById('editAccountBtn');
  const saveBtn = document.getElementById('saveAccountBtn');
  const cancelBtn = document.getElementById('cancelAccountBtn');

  if (dispNameInput) dispNameInput.disabled = true;
  if (editBtn) editBtn.style.display = 'inline-flex';
  if (saveBtn) saveBtn.style.display = 'none';
  if (cancelBtn) cancelBtn.style.display = 'none';
}

// ============================
// Avatar upload
// ============================
async function handleAvatarChange(e) {
  if (!userData) return;
  const file = e.target.files[0];
  if (!file) return;

  try {
    const ext = file.name.split('.').pop();
    const fileName = `${userData.user_id}-${Date.now()}.${ext}`;
    const filePath = `avatars/${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from('avatars')
      .upload(filePath, file);

    if (uploadError) throw uploadError;

    const { data: publicData } = supabase.storage.from('avatars').getPublicUrl(filePath);
    const publicUrl = publicData.publicUrl;

    const { error: updateError } = await supabase
      .from('users')
      .update({ avatar: publicUrl })
      .eq('user_id', userData.user_id);

    if (updateError) throw updateError;

    userData.avatar = publicUrl;
    updateUI();
    alert('อัปเดตรูปโปรไฟล์เรียบร้อย');
  } catch (err) {
    console.error('handleAvatarChange error:', err);
    alert('อัปโหลดรูปไม่สำเร็จ (ตรวจสอบว่า bucket "avatars" ถูกสร้างและเป็น public แล้ว)');
  }
}

// ============================
// Password modal
// ============================
function openPasswordModal() {
  const modal = document.getElementById('passwordModal');
  if (!modal) return;
  passwordVerified = false;
  showPasswordStep(1);
  modal.classList.add('show');
}

function closePasswordModal() {
  const modal = document.getElementById('passwordModal');
  if (!modal) return;
  modal.classList.remove('show');
}

function showPasswordStep(step) {
  const steps = document.querySelectorAll('.password-step');
  steps.forEach(s => s.classList.remove('active'));

  const target = document.getElementById(`step${step}`);
  if (target) target.classList.add('active');
}

// toggle eye icon
function togglePasswordField(fieldId) {
  const input = document.getElementById(fieldId);
  if (!input) return;
  input.type = input.type === 'password' ? 'text' : 'password';
}

// verify current password กับ Supabase
async function verifyCurrentPassword() {
  if (!userData) return;
  const currentPasswordInput = document.getElementById('currentPassword');
  if (!currentPasswordInput) return;

  const currentPassword = currentPasswordInput.value;
  if (!currentPassword) {
    alert('กรุณากรอกรหัสผ่านปัจจุบัน');
    return;
  }

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: userData.email,
      password: currentPassword,
    });

    if (error) {
      console.error('verifyCurrentPassword error:', error);
      alert('รหัสผ่านปัจจุบันไม่ถูกต้อง');
      return;
    }

    if (!data.session) {
      alert('ยืนยันตัวตนไม่สำเร็จ');
      return;
    }

    passwordVerified = true;
    showPasswordStep(3); // ข้าม OTP step ไปเลย ให้ไปตั้งรหัสใหม่ได้
  } catch (err) {
    console.error('verifyCurrentPassword exception:', err);
    alert('เกิดข้อผิดพลาดในการตรวจสอบรหัสผ่าน');
  }
}

// set new password
async function setNewPassword() {
  if (!passwordVerified) {
    alert('กรุณายืนยันรหัสผ่านปัจจุบันก่อน');
    return;
  }

  const newPasswordInput = document.getElementById('newPassword');
  const confirmInput = document.getElementById('confirmNewPassword');
  if (!newPasswordInput || !confirmInput) return;

  const newPassword = newPasswordInput.value;
  const confirmPassword = confirmInput.value;

  if (!newPassword || newPassword.length < 8) {
    alert('รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัวอักษร');
    return;
  }

  if (newPassword !== confirmPassword) {
    alert('รหัสผ่านใหม่ไม่ตรงกัน');
    return;
  }

  try {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      console.error('setNewPassword error:', error);
      alert('ไม่สามารถเปลี่ยนรหัสผ่านได้: ' + error.message);
      return;
    }

    alert('เปลี่ยนรหัสผ่านสำเร็จ กรุณาเข้าสู่ระบบใหม่');
    closePasswordModal();
    await supabase.auth.signOut();
    window.location.href = 'login.html';
  } catch (err) {
    console.error('setNewPassword exception:', err);
    alert('เกิดข้อผิดพลาดในการเปลี่ยนรหัสผ่าน');
  }
}

// ============================
// 2FA toggle (เก็บ flag ใน users.two_factor_enabled)
// ============================
async function toggle2FA() {
  if (!userData) return;
  const toggle = document.getElementById('twoFactorToggle');
  if (!toggle) return;

  const enabled = toggle.checked;

  try {
    const { error } = await supabase
      .from('users')
      .update({ two_factor_enabled: enabled })
      .eq('user_id', userData.user_id);

    if (error) throw error;

    userData.twoFactorEnabled = enabled;
    alert(enabled ? 'เปิด 2FA (จำลอง) เรียบร้อย' : 'ปิด 2FA แล้ว');
  } catch (err) {
    console.error('toggle2FA error:', err);
    alert('ไม่สามารถอัปเดตค่า 2FA ได้');
    // rollback UI
    toggle.checked = !enabled;
  }
}

// ============================
// Delete account (soft delete)
// ============================
async function confirmDeleteAccount() {
  if (!userData) return;

  const ok = confirm(
    'คุณแน่ใจหรือไม่ว่าต้องการลบบัญชี? การลบนี้จะไม่สามารถย้อนกลับได้',
  );
  if (!ok) return;

  try {
    // soft delete: เปลี่ยน status เป็น deleted
    const { error } = await supabase
      .from('users')
      .update({ status: 'deleted' })
      .eq('user_id', userData.user_id);

    if (error) throw error;

    alert('ลบบัญชี (soft delete) สำเร็จ จะออกจากระบบเดี๋ยวนี้');
    await supabase.auth.signOut();
    window.location.href = 'login.html';
  } catch (err) {
    console.error('confirmDeleteAccount error:', err);
    alert('ไม่สามารถลบบัญชีได้');
  }
}

// ============================
// Logout
// ============================
async function logout() {
  await supabase.auth.signOut();
  window.location.href = 'login.html';
}

// ============================
// Export to window (ใช้งานจาก HTML onclick="...")
// ============================
window.toggleEditMode = toggleEditMode;
window.saveAccountChanges = saveAccountChanges;
window.cancelAccountChanges = cancelAccountChanges;
window.handleAvatarChange = handleAvatarChange;
window.openPasswordModal = openPasswordModal;
window.closePasswordModal = closePasswordModal;
window.togglePasswordField = togglePasswordField;
window.verifyCurrentPassword = verifyCurrentPassword;
window.setNewPassword = setNewPassword;
window.toggle2FA = toggle2FA;
window.confirmDeleteAccount = confirmDeleteAccount;
window.logout = logout;
