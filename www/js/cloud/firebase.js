/* Còpia al núvol amb Firebase (entrada amb Google). La configuració web és pública:
   la protecció real són les regles de firestore.rules. */
const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyCZebdg0v4fRLEr93PmlswXUWQo7ZhZJPw',
  authDomain: 'flama-7f1f2.firebaseapp.com',
  projectId: 'flama-7f1f2',
  storageBucket: 'flama-7f1f2.firebasestorage.app',
  messagingSenderId: '159018077686',
  appId: '1:159018077686:web:c953c31b5bcc37c5bc0bd7'
};
const CLOUD_META = 'flamaCloud'; // { uid, stamp } de l'última còpia sincronitzada en este dispositiu
let cloudReady = null, cloudTimer = null;

function loadCloudScript(name) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = `https://www.gstatic.com/firebasejs/12.19.0/firebase-${name}-compat.js`;
    s.onload = resolve;
    s.onerror = () => { s.remove(); reject(new Error('Sense connexió amb Firebase')); };
    document.head.appendChild(s);
  });
}

// El SDK es carrega a banda perquè l'app continue funcionant sense connexió.
function initCloud() {
  cloudReady ||= (async () => {
    for (const name of ['app', 'auth', 'firestore']) await loadCloudScript(name);
    if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
    await new Promise(done => firebase.auth().onAuthStateChanged(() => { renderCloud(); done(); }));
  })().catch(e => { cloudReady = null; throw e; });
  return cloudReady;
}

const cloudMeta = () => { try { return JSON.parse(localStorage.getItem(CLOUD_META)) || {}; } catch (e) { return {}; } };
const cloudDoc = uid => firebase.firestore().collection('users').doc(uid);

function renderCloud() {
  const user = window.firebase?.auth().currentUser;
  document.getElementById('cloudCard')?.classList.toggle('hidden', !!user);
  document.getElementById('cloudLogin')?.classList.toggle('hidden', !!user);
  document.getElementById('cloudActions')?.classList.toggle('hidden', !user);
  const status = document.getElementById('cloudStatus');
  if (!status) return;
  const meta = cloudMeta();
  status.textContent = !user ? 'Sense sessió'
    : meta.uid === user.uid ? `${user.email} · última còpia: ${new Date(meta.stamp).toLocaleString('ca-ES')}`
    : `${user.email} · tria «Pujar» o «Baixar» per a començar`;
}

// A l'APK l'entrada és nativa (Google no permet el popup dins d'un WebView); en la web, popup.
async function cloudSignIn() {
  try {
    await initCloud();
    if (isNativeApp()) {
      const result = await nativePlugin('FirebaseAuthentication').signInWithGoogle();
      const credential = firebase.auth.GoogleAuthProvider.credential(result.credential?.idToken);
      await firebase.auth().signInWithCredential(credential);
    } else {
      await firebase.auth().signInWithPopup(new firebase.auth.GoogleAuthProvider());
    }
    renderCloud();
  } catch (e) { showToast(`No s'ha pogut entrar amb Google (${e.code || e.message})`); }
}

async function cloudSignOut() {
  if (isNativeApp()) await nativePlugin('FirebaseAuthentication').signOut().catch(() => {});
  await firebase.auth().signOut();
  renderCloud();
}

// No trepitja mai una còpia que este dispositiu no coneix sense confirmar-ho.
async function cloudPush(silent) {
  try {
    await initCloud();
    const user = firebase.auth().currentUser;
    if (!user) return;
    const meta = cloudMeta();
    if (silent && meta.uid !== user.uid) return;
    const ref = cloudDoc(user.uid);
    const remote = (await ref.get({ source: 'server' })).data();
    if (remote && (meta.uid !== user.uid || meta.stamp !== remote.updatedAt)) {
      if (silent) return showToast('Hi ha una còpia diferent al núvol: revisa Backup');
      if (!confirm(`La còpia del núvol és del ${new Date(remote.updatedAt).toLocaleString('ca-ES')}. Vols substituir-la?`)) return;
    }
    const stamp = Date.now();
    await ref.set({ data: JSON.stringify(appState), updatedAt: stamp });
    localStorage.setItem(CLOUD_META, JSON.stringify({ uid: user.uid, stamp }));
    renderCloud();
    if (!silent) showToast('Còpia pujada');
  } catch (e) { if (!silent) showToast(`Error en pujar (${e.code || e.message})`); }
}

async function cloudPull() {
  try {
    await initCloud();
    const user = firebase.auth().currentUser;
    const remote = (await cloudDoc(user.uid).get({ source: 'server' })).data();
    if (!remote) return showToast('Encara no hi ha cap còpia al núvol');
    if (!confirm('Se substituiran les dades d\'este dispositiu per les del núvol. Continuar?')) return;
    const restored = sanitizeState(JSON.parse(remote.data));
    localStorage.setItem('flamaBeforeCloud', JSON.stringify(appState));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(restored));
    localStorage.setItem(CLOUD_META, JSON.stringify({ uid: user.uid, stamp: remote.updatedAt }));
    location.reload();
  } catch (e) { showToast(`Error en baixar (${e.code || e.message})`); }
}

// Després de vincular el dispositiu, cada canvi es puja sol uns segons més tard.
const saveStateLocal = saveState;
saveState = function () {
  saveStateLocal();
  if (!cloudMeta().uid) return;
  clearTimeout(cloudTimer);
  cloudTimer = setTimeout(() => cloudPush(true), 5000);
};

window.addEventListener('load', () => initCloud().catch(() => {}));
