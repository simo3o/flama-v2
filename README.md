# 🔥 Flama híbrid

> Programació de Funcional adaptada a torns de guàrdia 24h, amb progressió anual, Zona 2 aeròbica i prehabilitació diària.

[![PWA](https://img.shields.io/badge/PWA-ready-E65100)](https://web.dev/progressive-web-apps/)
[![Offline](https://img.shields.io/badge/offline-ready-1B6D32)](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API)
[![License](https://img.shields.io/badge/license-MIT-blue)](./LICENSE)
[![Made with](https://img.shields.io/badge/made%20with-HTML%20%2B%20CSS%20%2B%20JS-F7DF1E)](https://developer.mozilla.org/en-US/docs/Web)

---

## 📖 Què és?

**Flama híbrid** és una aplicació web progressiva (PWA) per a atletes de Funcional que treballen amb torns de guàrdia de 24 hores (bombers, sanitaris, policies, etc.). Genera automàticament un programa d'entrenament **equilibrat i progressiu** que s'adapta al teu calendari real de guàrdies, pauses i fatiga.

No és un "workout of the day" aleatori. És un **motor de programació** basat en periodització per blocs (5 cicles de 12 setmanes = 60 setmanes, repetible indefinidament) amb:

- **5 cicles diferenciats** (base estructural, motor aeròbic, llindar lactàtic, potència, pic i consolidació)
- **Progressió ondulant** amb deloads programats i tests periòdics
- **Generador variable inspirat en Wodproof**, adaptat als torns (5 dies principals + Z2/recuperació)
- **Track híbrid sense halterofília**: mateix estímul de potència amb KB, DB i moviments més senzills
- **Adaptació a guàrdies 24h** amb cadència lliure i overrides per data
- **Zona 2 progressiva** al llarg de l'any
- **Prehabilitació diària** per prevenir lesions
- **Auto-regulació** via RPE i readiness
- **Tracking de volum** amb ratio agut:crònic, monotonia i strain

---

## ✨ Característiques

### 🧠 Motor intel·ligent

- **Cadència de guàrdies configurable**: des de `1-3` (clàssic) fins a `2-3`, `3-2`, `1-7`, el que necessitis. També pots definir regles amb data efectiva (canvis de torn, vacances).
- **Overrides dia a dia**: marca un dia concret com a guàrdia, post-guàrdia, descans o entrenament sense tocar la cadència base.
- **Generador variable i deterministic**: cada sessió combina blocs segons la data, el macrocicle i la recuperació; amb el mateix estat, la mateixa data sempre genera la mateixa sessió.
- **Adaptació contínua**:
  - Readiness factor: -5% per guàrdia dura (8 dies), -10% per sessió no completada (7 dies), mínim 0.75
  - RPE auto-regulació: >8.5 → -5% càrrega, >8.0 → -3%, <6.0 → +5%
  - Age adjustment: volum reduït 5-15% segons edat
  - Macro bonus: +2% per cada 300 sessions completades (sostre +15%)

### 📅 Calendari i planificació

- Vista mensual amb codi de colors (guàrdia, post-guàrdia, test, pausa, override)
- Pausa del programa per vacances, malaltia o molèsties
- "No puc entrenar avui" amb cascade (l'estímul exacte es recupera al següent dia hàbil) o skip
- Mode híbrid vs Funcional per a cada dia

### 🏆 Marques i progressió

- Catàleg de PRs amb percentils màster (IWF/IPF ajustat per edat i pes)
- Historial i gràfic d'evolució de cada marca
- Benchmarks clàssics (Fran, Grace, Cindy, Murph) amb validació de rangs
- Tests periòdics a les setmanes 6, 12, 24, 36, 48, 60

### 📊 Volum i recuperació

- Volum setmanal real (kg × reps × sèries per bloc)
- Ratio agut:crònic (òptim 0.8-1.3)
- Monotonia de Foster (òptim <2.0)
- Strain (òptim 500-1000 UA)
- Gràfic de les últimes 8 setmanes
- Readiness actual amb factors de fatiga i RPE

### 🔧 Altres

- **100% local**: totes les dades es guarden a `localStorage` del navegador
- **Backup JSON**: exporta/importa tota la base de dades
- **PWA offline**: funciona sense connexió gràcies al Service Worker
- **Instal·lable**: icona de flama a la pantalla d'inici (Android i iOS)
- **Sense dependències**: HTML + CSS + JS pur, sense build, sense frameworks, sense servidor
- **Multi-pestanya**: detecta canvis fets en una altra pestanya via `storage` event

---

## 📸 Captures

> *(Aquí pots afegir captures de pantalla de les vistes principals: Avui, Calendari, Marques, Volum)*

| Avui | Calendari | Marques | Volum |
|------|-----------|---------|-------|
| ![Avui](./screenshots/today.png) | ![Calendari](./screenshots/calendar.png) | ![Marques](./screenshots/prs.png) | ![Volum](./screenshots/volume.png) |

---

## 🚀 Instal·lació

### Opció 1: GitHub Pages (recomanat)

1. **Fes un fork** d'aquest repositori (o clona'l i crea'n un de nou)
2. **Activa GitHub Pages**: Settings → Pages → Source: `main` branch, `/ (root)`
3. Espera 1-2 minuts
4. Obre `https://el-teu-usuari.github.io/flama-hibrid/`
5. **Instal·la-la com a app**:
   - **Android (Chrome)**: menú (⋮) → "Instal·lar app" o "Afegir a la pantalla d'inici"
   - **iOS (Safari)**: botó Compartir → "Afegir a la pantalla d'inici"
   - **Escriptori**: barra d'adreces → icona d'instal·lar

### Opció 2: Servidor local

```bash
# Clona el repositori
git clone https://github.com/el-teu-usuari/flama-hibrid.git
cd flama-hibrid

# Serveix amb Python (o qualsevol servidor HTTP)
python3 -m http.server 8000

# Obre http://localhost:8000/index.html
---

## 🗂️ Estructura del projecte

```
www/                 App web (és el que empaqueta Capacitor)
  index.html · manifest.json · sw.js
  css/styles.css
  js/config.js       Constants: cicles, setmanes, moviments
  js/core/           Dates, volum i estat (localStorage)
  js/engine/         Guàrdies, programa, sessions, càrrega i adaptació
  js/ui/             Una pantalla o funció per fitxer
  js/main.js         Arrancada
tests/               Proves del motor (npm test)
```

Els scripts són clàssics (sense build) i **l'ordre en `index.html` importa**. Si n'afegeixes un, posa'l també en `www/sw.js`.

## 📱 App d'Android (pendent de generar)

```bash
npm install @capacitor/core @capacitor/android
npm install -D @capacitor/cli
npx cap add android
npx cap sync && npx cap open android
```

## 🔐 Configuració de Firebase

La clau web de Firebase no es guarda al repositori. La configuració es genera des dels secrets de GitHub Actions:

1. Afegeix el secret `FIREBASE_WEB_CONFIG` amb el JSON o l'objecte JavaScript de configuració web de Firebase.
2. Per compilar Android, afegeix també el secret `GOOGLE_SERVICES_JSON` amb el contingut de `google-services.json`.
3. Per desenvolupament local, copia `www/js/cloud/firebase-config.example.js` a `www/js/cloud/firebase-config.js` i omple els valors. Aquest fitxer i `google-services.json` estan ignorats per Git.

Sense aquesta configuració, l'app continua funcionant localment però l'entrada i la còpia al núvol no estan disponibles. Si el secret falta o no conté una configuració vàlida, els workflows mostren un avís i generen la versió local sense núvol en lloc de fer fallar la compilació. La protecció de les dades deu venir de `firestore.rules` i de les restriccions de la clau a Firebase Console.
