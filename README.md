# ☕ Coffee Shop API

Backend du projet fil rouge **« Vente en ligne de cafés »** pour la formation **mini apps Tencent Cloud**.
Les apprenants réalisent la mini app (front) et consomment cette API REST.

- **Stack** : NestJS 12 · TypeScript · PostgreSQL 16 · Prisma 7 · JWT · Swagger
- **Images** : URL publiques (Unsplash) par défaut, copiables vers **Cloudinary** (offre gratuite)
- **Paiement** : simulé (aucune donnée bancaire stockée)

---

## 🌍 API en ligne

Pour les apprenants : rien à installer, il suffit de renseigner `BASE_URL` dans la mini app.

| Usage | Adresse |
|---|---|
| `BASE_URL` **V1** (sans authentification, pour commencer) | `https://coffee-shop-api-ic50.onrender.com/api/v1` |
| `BASE_URL` **V2** (avec authentification) | `https://coffee-shop-api-ic50.onrender.com/api/v2` |
| **Swagger** : documentation interactive | https://coffee-shop-api-ic50.onrender.com/docs |
| État de l'API | https://coffee-shop-api-ic50.onrender.com/api/health |

---

## 🚀 Démarrage rapide (en local)

Prérequis : Node.js 22+ (24 recommandé), Docker.

```bash
npm install
cp .env.example .env          # puis remplacer JWT_SECRET et MINIAPP_CLIENT_SECRET
docker compose up -d          # PostgreSQL sur le port 5433
npm run db:deploy             # applique les migrations
npm run db:seed               # 8 catégories, 63 cafés, 1 utilisateur démo
npm run start:dev
```

| URL | Description |
|---|---|
| http://localhost:3000/api/v1 | API **V1**, sans authentification |
| http://localhost:3000/api/v2 | API **V2**, avec authentification |
| http://localhost:3000/docs | **Swagger** : documentation interactive |
| http://localhost:3000/docs/json | Spécification OpenAPI (JSON) |

**Utilisateur démo** : MSISDN `770000000` (code simulé `TESTCODE-770000000`)

### 🗂️ Données de démonstration

Le seed crée **63 cafés** répartis en **8 catégories**, chacun avec sa photo :

| Catégorie (`slug`) | Produits | Exemples |
|---|---|---|
| Arabica (`arabica`) | 14 | Moka d'Éthiopie, Kenya AA, Jamaïque Blue Mountain |
| Robusta (`robusta`) | 7 | Robusta Vietnam, Robusta Cameroun |
| Assemblages (`assemblage`) | 8 | Signature Maison, Assemblage Dakar |
| Espresso (`espresso`) | 8 | Espresso Classico, Espresso Napoli |
| Décaféiné (`decafeine`) | 5 | Décaféiné Colombie, Décaféiné Swiss Water |
| Café Touba (`cafe-touba`) | 8 | Café Touba Traditionnel, Café Touba Gingembre |
| Cafés gourmands (`gourmand`) | 7 | Café Vanille, Café Caramel, Café Bissap |
| Cafés glacés (`glace`) | 6 | Cold Brew Original, Latte Glacé, Dalgona |

De quoi tester tous les cas d'affichage :
- **Pagination** : 63 produits, soit 6 pages avec la limite par défaut (12).
- **Ruptures de stock** (`stock: 0`, `inStock: false`) : 6 produits, dont Robusta Vietnam et Cold Brew To Go.
- **Jamais vendus** (`salesCount: 0`) : absents des meilleures ventes.
- **Prix** : de 2 500 à 12 000 FCFA ; **intensité** de 2 à 5.

---

## 🧭 V1 sans auth, V2 avec auth

Les deux versions tournent **en même temps**, dans le même déploiement et sur la même base :
on commence avec la V1, puis chacun passe à la V2 quand il est prêt.

| | V1 | V2 |
|---|---|---|
| Adresse | `/api/v1` | `/api/v2` |
| Catalogue, catégories, meilleures ventes | public | public |
| Commandes | en-tête `X-Guest-Id` | en-tête `Authorization: Bearer <session_token>` |
| Réponses | identiques | identiques |

### Commencer avec la V1

Les commandes ont besoin d'un propriétaire, sinon toute la classe verrait les mêmes.
La mini app génère un identifiant au premier lancement et le garde en local :

```js
export function getGuestId() {
  let guestId = wx.getStorageSync('guestId');
  if (!guestId) {
    guestId = `guest-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    wx.setStorageSync('guestId', guestId);
  }
  return guestId;
}

// Sur chaque appel à /orders
header: { 'X-Guest-Id': getGuestId() }
```

Format : 16 à 64 caractères (lettres, chiffres, `-`, `_`), sinon **400**.

### Passer de la V1 à la V2

1. Dans `BASE_URL`, remplacer `/api/v1` par `/api/v2`.
2. Au lancement, ouvrir une session avec `POST /auth` (voir ci-dessous) et garder le `session_token`.
3. Remplacer l'en-tête `X-Guest-Id` par `Authorization: Bearer <session_token>`.
4. Gérer le **401** : rouvrir une session, puis relancer la requête.

Les pages et le format des réponses ne changent pas. Les commandes passées en V1 restent en V1 :
elles n'apparaissent pas dans le compte V2.

> ⚠️ `X-Guest-Id` n'est **pas** une authentification : qui connaît l'identifiant voit les commandes.
> Après la formation, couper la V1 avec `API_V1_ENABLED=false` : `/api/v1` répond alors **410**.

---

## 🔐 Authentification (V2)

L'utilisateur ne saisit **ni email ni mot de passe** : c'est la **mini app** qui s'authentifie
auprès du backend, à partir de l'identité Max it. L'utilisateur est identifié par son
**MSISDN** (son numéro de téléphone) et son compte est créé à sa première connexion.

```
Mini app ── miniSDK.login() (nativeLogin) ──▶ code à usage unique
Mini app ── POST /api/v2/auth { client_id, client_secret, grant_type, code } ──▶ Backend
Backend  ── vérifie le client, puis le code → MSISDN ──▶ { session_token, expires_in }
Mini app ── Authorization: Bearer <session_token> ──▶ toutes les routes 🔐
```

1. Côté mini app, renseigner `utils/config.js` :

```js
BASE_URL: 'https://coffee-shop-api-ic50.onrender.com/api/v2',
AUTH_URL: '/auth',
CLIENT_ID: 'coffee-shop-miniapp',      // = MINIAPP_CLIENT_ID
CLIENT_SECRET: '<MINIAPP_CLIENT_SECRET>',
GRANT_TYPE: 'client_credentials',
```

2. `utils/apis/auth.js` envoie le code en `application/x-www-form-urlencoded` (le JSON est aussi accepté) :

```
POST /api/v2/auth
client_id=coffee-shop-miniapp&client_secret=...&grant_type=client_credentials&code=TESTCODE-770000000
```

3. Réponse (noms en snake_case, contrat attendu par la mini app) :

```json
{
  "session_token": "eyJhbGciOi...",
  "token_type": "Bearer",
  "expires_in": 604800,
  "user": { "id": 1, "msisdn": "770000000" }
}
```

4. La mini app envoie `Authorization: Bearer <session_token>` sur chaque requête et rouvre
   une session à l'expiration. `GET /api/v2/auth/me` renvoie l'utilisateur courant.

| Réponse | Cause |
|---|---|
| **400** | Champ manquant, ou `grant_type` différent de `client_credentials` |
| **401** `Client non autorisé` | `client_id` / `client_secret` incorrects |
| **401** `Code de connexion invalide ou expiré` | Code refusé |

> ⚠️ **Mode formation** : le backend accepte les codes du SDK en mode simulation
> (`TESTCODE-<msisdn>`), sans les vérifier auprès de TCMPP. N'importe qui peut donc
> fabriquer un code : ne pas utiliser tel quel en production. La vérification réelle
> se branche dans `src/auth/login-code-verifier.ts`.
> Le `client_secret` est embarqué dans la mini app : il identifie l'application, il ne protège pas les données.

Dans Swagger : appeler `POST /api/v2/auth`, puis bouton **Authorize** et coller le `session_token` (sans `Bearer`).

---

## 📚 Endpoints

🔓 public · 👤 `X-Guest-Id` en V1, `session_token` en V2 · 🔐 `session_token` obligatoire

Remplacer `{v}` par `v1` ou `v2`. Les exemples plus bas utilisent `v1` : ils sont identiques en `v2`.

| Méthode | Route | Accès | Rôle |
|---|---|---|---|
| GET | `/api/{v}/categories` | 🔓 | Types de cafés (+ nombre de produits) |
| GET | `/api/{v}/products` | 🔓 | Catalogue : `category`, `search`, `ids`, `sort`, `page`, `limit` |
| GET | `/api/{v}/products/best-sellers` | 🔓 | Meilleures ventes (`limit`, 6 par défaut) |
| GET | `/api/{v}/products/:id` | 🔓 | Détail d'un produit |
| POST | `/api/{v}/orders` | 👤 | **Valider le panier local** `{ items: [{ productId, quantity }] }` → commande `PENDING` |
| GET | `/api/{v}/orders` | 👤 | Historique des commandes |
| GET | `/api/{v}/orders/:id` | 👤 | Détail d'une commande |
| POST | `/api/{v}/orders/:id/pay` | 👤 | **Paiement simulé** → `PAID` |
| POST | `/api/{v}/orders/:id/cancel` | 👤 | Annuler une commande non payée |
| POST | `/api/v2/auth` | 🔓 | **V2 seulement** : ouvrir une session (code nativeLogin) |
| GET | `/api/v2/auth/me` | 🔐 | **V2 seulement** : utilisateur courant |
| GET | `/api/health` | 🔓 | État de l'API (sans version) |

### Exemples de catalogue

```
GET /api/v1/products?category=cafe-touba
GET /api/v1/products?search=éthiopie&sort=price_asc
GET /api/v1/products?sort=popular&page=2&limit=6
GET /api/v1/products?ids=3,7,12&limit=50      # produits likés ou du panier local
```

`sort` : `newest` (défaut), `price_asc`, `price_desc`, `popular`.
Réponse paginée : `{ "data": [...], "meta": { "page", "limit", "total", "totalPages" } }`.

### ❤️ Likes et 🛒 panier : stockés dans la mini app

Le panier et les likes ne sont **pas** enregistrés sur le serveur : la mini app les garde dans
son stockage local (`wx.setStorageSync`). Ajouter, retirer ou liker ne coûte donc aucun appel API.

- **Stocker uniquement des identifiants** : `likes = [3, 7]`, `cart = [{ productId: 3, quantity: 2 }]`.
  Pas de prix : ils peuvent changer.
- **Afficher** la page « Mes likes » ou le panier : un seul appel `GET /api/v1/products?ids=3,7&limit=50`
  pour obtenir les infos à jour (prix, stock, image). Un produit absent de la réponse n'existe plus :
  le retirer du stockage local.

### Commande

```json
POST /api/v1/orders
{ "items": [{ "productId": 3, "quantity": 2 }, { "productId": 7, "quantity": 1 }] }
```

- Le backend **ne fait pas confiance au panier local** : il relit les produits, recalcule les prix et le total,
  et réserve le stock. Le montant qui fait foi est celui de la réponse.
- **Tout ou rien** : si un produit manque de stock (**409**) ou n'existe plus (**404**), rien n'est modifié.
  Le message indique le produit en cause pour mettre à jour le panier.
- **400** : panier vide, quantité hors de 1 à 99, produit en double, ou champ inconnu (ex. `price`).
- Après un **201**, vider le panier local.
- Les **meilleures ventes** (`salesCount`) ne sont comptées qu'au **paiement**.
- Annuler une commande `PENDING` remet les produits en stock.

### 💳 Paiement simulé

```json
POST /api/v1/orders/12/pay
{ "cardNumber": "4242424242424242", "cardHolder": "AWA DIOP" }
```

| Carte | Résultat |
|---|---|
| `4000000000000002` | ❌ **402** `PAYMENT_DECLINED` (pour tester l'affichage d'erreur) |
| toute autre carte à 16 chiffres | ✅ **200**, commande `PAID` |

---

## ⚠️ Format des erreurs

Toutes les erreurs ont la même forme, à gérer une seule fois côté front :

```json
{
  "statusCode": 400,
  "error": "BAD_REQUEST",
  "message": "Les données envoyées sont invalides",
  "details": ["code should not be empty"],
  "path": "/api/v2/auth",
  "timestamp": "2026-12-10T10:00:00.000Z"
}
```

| Code | `error` | Cas typiques |
|---|---|---|
| 400 | `BAD_REQUEST` | Validation (`details`), panier vide, produit en double, `X-Guest-Id` absent (V1) |
| 401 | `UNAUTHORIZED` | Token absent/invalide/expiré, client ou code de connexion refusé |
| 402 | `PAYMENT_DECLINED` | Paiement refusé |
| 404 | `NOT_FOUND` | Produit / commande introuvable |
| 409 | `CONFLICT` | Stock insuffisant, commande déjà payée |
| 410 | `GONE` | API V1 désactivée |

---

## 💰 Prix

Les prix (`price`, `total`, `lineTotal`) sont des **entiers en FCFA**. Le front se charge du formatage (`4 500 FCFA`).

---

## 📱 Configuration de la mini app (Tencent Cloud)

Les mini apps n'appellent que des domaines **HTTPS déclarés** dans la console :

- **request** : le domaine de l'API déployée (ex. `https://api.mon-domaine.com`)
- **downloadFile / images** : `https://images.unsplash.com` et/ou `https://res.cloudinary.com`

En local, activer l'option de l'outil de développement qui désactive la vérification des domaines.

---

## 🖼️ Images sur Cloudinary (optionnel)

1. Créer un compte gratuit sur cloudinary.com.
2. Renseigner `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` dans `.env` (**jamais commités**).
3. Lancer :

```bash
npm run images:upload
```

Les images sont copiées dans le dossier `coffee-shop/products` et `imageUrl` est mis à jour avec une URL optimisée (format et qualité automatiques). Le script est relançable sans doublon.

---

## 🛠️ Scripts

| Script | Rôle |
|---|---|
| `npm run start:dev` | API en mode watch |
| `npm run build` / `npm run start:prod` | Build et lancement production |
| `npm run db:migrate -- --name <nom>` | Créer une migration (développement) |
| `npm run db:deploy` | Appliquer les migrations |
| `npm run db:seed` | Données de démo (réinitialise stock et ventes des produits de démo) |
| `npm run db:reset` | ⚠️ Vide la base, rejoue les migrations et le seed |
| `npm run db:setup:remote` | Migrations et seed sur la base en ligne (`.env.neon`) |
| `npm run db:studio` | Interface Prisma Studio |
| `npm test` | Tests unitaires |
| `npm run test:e2e` | Tests e2e (base `coffee_shop_test` du conteneur Docker) |
| `npm run lint` | Linter |

---

## 🐳 Docker

```bash
docker build -t coffee-shop-api .
docker run -p 3000:3000 \
  -e DATABASE_URL="postgresql://user:pass@host:5432/coffee_shop" \
  -e JWT_SECRET="un-secret-long-et-aleatoire" \
  -e MINIAPP_CLIENT_ID="coffee-shop-miniapp" \
  -e MINIAPP_CLIENT_SECRET="secret-partage-avec-la-mini-app" \
  coffee-shop-api
```

Le conteneur applique les migrations en attente avant de démarrer.
Ajouter `-e API_V1_ENABLED=false` pour ne garder que la V2.

---

## ☁️ Déploiement : Render + Neon (gratuit)

L'API tourne sur **Render** (image Docker, HTTPS fourni) et la base sur **Neon**.
La base gratuite de Render n'est pas utilisée : elle expire 30 jours après sa création.

### 1. Créer la base sur Neon

1. Sur [neon.com](https://neon.com), créer un projet dans la région **AWS Frankfurt** (`aws-eu-central-1`).
2. Cliquer sur **Connect**, désactiver **Connection pooling** et copier l'URL
   (l'hôte ne doit **pas** contenir `-pooler`).
3. À la racine du projet, créer `.env.neon` (ignoré par Git) :

```bash
DATABASE_URL="postgresql://...?sslmode=require"
```

4. Créer les tables et remplir le catalogue :

```bash
npm run db:setup:remote
```

### 2. Déployer l'API sur Render

1. Sur [render.com](https://render.com), se connecter avec GitHub, puis **New > Blueprint** et choisir ce dépôt.
   Render lit `render.yaml`.
2. Coller l'URL Neon quand Render demande `DATABASE_URL`. Les secrets `JWT_SECRET` et
   `MINIAPP_CLIENT_SECRET` sont générés automatiquement.
3. Vérifier `https://<service>.onrender.com/api/health`, puis `/docs`.

Chaque push sur `main` redéploie l'API et applique les nouvelles migrations.

### 3. Brancher la mini app

- `BASE_URL` : `https://coffee-shop-api-ic50.onrender.com/api/v1` (puis `/api/v2`).
- Déclarer `https://coffee-shop-api-ic50.onrender.com` dans les domaines **request** de la console TCMPP.
- Pour la V2, donner aux apprenants `MINIAPP_CLIENT_SECRET` (Render > **Environment**).

### Limites des offres gratuites

- **Mise en veille** : Render arrête l'API après 15 minutes sans requête. **UptimeRobot** appelle
  `/api/health` régulièrement pour la garder active. Cette route n'interroge pas la base :
  ne pas surveiller une route du catalogue, qui empêcherait Neon de se mettre en veille.
- **Quotas** : 750 heures par mois chez Render, partagées entre tous les services gratuits du compte
  (une API active en continu en utilise jusqu'à 744) ; 1 Go et 100 heures de calcul (CU-h) par mois et par projet chez Neon.
- **Stock** : relancer `npm run db:setup:remote` remet le stock et les ventes de démo à leurs valeurs initiales.

---

## 🧱 Architecture

```
src/
├── auth/         session mini app (V2), invités (V1), guards
├── users/        accès aux utilisateurs
├── categories/   types de cafés
├── products/     catalogue, recherche, meilleures ventes
├── orders/       commandes, paiement, annulation
├── payments/     simulateur de paiement
├── prisma/       client Prisma unique
└── common/       format d'erreur, pagination
```

Chaque module suit **Controller → Service → Repository** : le contrôleur gère le HTTP, le service porte les règles métier, le repository fait les requêtes Prisma. Les DTO décrivent les entrées (validées) et les sorties (documentées dans Swagger).
