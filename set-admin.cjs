const admin = require('firebase-admin');

// 1. Download file JSON Service Account dari Firebase Console
//    (Project Settings > Service Accounts > Generate New Private Key)
// 2. Letakkan file JSON tersebut di folder yang sama dengan script ini
// 3. Ganti path di bawah ini dengan nama file JSON yang sudah didownload
const serviceAccount = require("./serviceAccountKey.json");

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

// Ganti dengan email yang ingin dijadikan admin
const email = 'albanigaming05@gmail.com';

async function setAdminClaim(userEmail) {
  try {
    const user = await admin.auth().getUserByEmail(userEmail);
    await admin.auth().setCustomUserClaims(user.uid, { admin: true });
    console.log(`✅ Berhasil! User ${userEmail} (UID: ${user.uid}) sekarang adalah Admin.`);
    console.log('');
    console.log('⚠️  PENTING: User harus LOGOUT dan LOGIN LAGI di dashboard');
    console.log('   agar Custom Claims (admin: true) aktif di token baru.');
    process.exit();
  } catch (error) {
    console.error('❌ Gagal menyetel admin:', error.message);
    process.exit(1);
  }
}

setAdminClaim(email);
